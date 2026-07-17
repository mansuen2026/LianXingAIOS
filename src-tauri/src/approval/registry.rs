use super::{
    error::ApprovalError,
    hash::{action_hash, content_hash},
    types::*,
};
use serde_json::Value;
use std::{
    collections::VecDeque,
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

pub const MAX_APPROVAL_RECORDS: usize = 500;
const DEFAULT_EXPIRY_MS: u64 = 600_000;
const CRITICAL_EXPIRY_MS: u64 = 300_000;
#[derive(Default)]
pub struct ApprovalRegistry(Mutex<VecDeque<ApprovalRecord>>);

impl ApprovalRegistry {
    pub fn create(&self, input: ApprovalCreateInput) -> Result<ApprovalRecord, ApprovalError> {
        validate_input(&input)?;
        let mut records = self.lock()?;
        expire_locked(&mut records);
        let fingerprint = content_hash(
            input.category.as_str(),
            &input.project_root,
            &input.action_type,
            &input.action_payload,
        );
        if let Some(existing) = records.iter().find(|r| {
            r.content_hash == fingerprint
                && matches!(r.status, ApprovalStatus::Pending | ApprovalStatus::Approved)
        }) {
            return Ok(existing.clone());
        }
        if records.len() >= MAX_APPROVAL_RECORDS {
            cleanup_completed(&mut records);
            if records.len() >= MAX_APPROVAL_RECORDS {
                return Err(ApprovalError::full());
            }
        }
        let policy = policy(&input.category);
        let now = now_ms();
        let record = ApprovalRecord {
            id: input.id.clone(),
            category: input.category.clone(),
            risk_level: policy.effective_risk,
            title: input.title,
            description: input.description,
            reason: input.reason,
            source: input.source,
            project_root: input.project_root.clone(),
            action_type: input.action_type.clone(),
            action_payload_hash: action_hash(
                &input.id,
                input.category.as_str(),
                &input.project_root,
                &input.action_type,
                &input.action_payload,
            ),
            created_at: now.to_string(),
            expires_at: (now + policy.expires_in_ms as u128).to_string(),
            status: ApprovalStatus::Pending,
            requires_reauthentication: policy.requires_explicit_phrase.is_some(),
            metadata: input.metadata,
            warnings: policy.warnings,
            content_hash: fingerprint,
            expires_at_ms: now + policy.expires_in_ms as u128,
        };
        records.push_back(record.clone());
        Ok(record)
    }
    pub fn get(&self, id: &str) -> Result<ApprovalRecord, ApprovalError> {
        let mut records = self.lock()?;
        expire_locked(&mut records);
        records
            .iter()
            .find(|r| r.id == id)
            .cloned()
            .ok_or_else(|| ApprovalError::not_found(id))
    }
    pub fn list(&self) -> Result<Vec<ApprovalRecord>, ApprovalError> {
        let mut records = self.lock()?;
        expire_locked(&mut records);
        Ok(records.iter().rev().cloned().collect())
    }
    pub fn approve(&self, id: &str) -> Result<ApprovalRecord, ApprovalError> {
        self.transition(id, ApprovalStatus::Pending, ApprovalStatus::Approved)
    }
    pub fn reject(&self, id: &str) -> Result<ApprovalRecord, ApprovalError> {
        self.transition(id, ApprovalStatus::Pending, ApprovalStatus::Rejected)
    }
    pub fn cancel(&self, id: &str) -> Result<ApprovalRecord, ApprovalError> {
        self.transition(id, ApprovalStatus::Pending, ApprovalStatus::Cancelled)
    }
    pub fn supersede(&self, id: &str) -> Result<ApprovalRecord, ApprovalError> {
        let mut records = self.lock()?;
        expire_locked(&mut records);
        let record = find_mut(&mut records, id)?;
        if !matches!(
            record.status,
            ApprovalStatus::Pending | ApprovalStatus::Approved
        ) {
            return Err(ApprovalError::invalid_transition(id));
        }
        record.status = ApprovalStatus::Superseded;
        Ok(record.clone())
    }
    pub fn verify(
        &self,
        id: &str,
        category: &ApprovalCategory,
        root: &str,
        action_type: &str,
        payload: &Value,
    ) -> Result<ApprovalRecord, ApprovalError> {
        let mut records = self.lock()?;
        expire_locked(&mut records);
        let record = find_mut(&mut records, id)?;
        match record.status {
            ApprovalStatus::Approved => {}
            ApprovalStatus::Expired => {
                return Err(ApprovalError::new(
                    "APPROVAL_EXPIRED",
                    "The approval has expired.",
                    Some(id),
                ))
            }
            ApprovalStatus::Consumed => {
                return Err(ApprovalError::new(
                    "APPROVAL_ALREADY_USED",
                    "The approval has already been consumed.",
                    Some(id),
                ))
            }
            ApprovalStatus::Rejected => {
                return Err(ApprovalError::new(
                    "APPROVAL_REJECTED",
                    "The approval was rejected.",
                    Some(id),
                ))
            }
            ApprovalStatus::Cancelled => {
                return Err(ApprovalError::new(
                    "APPROVAL_CANCELLED",
                    "The approval was cancelled.",
                    Some(id),
                ))
            }
            ApprovalStatus::Superseded => {
                return Err(ApprovalError::new(
                    "APPROVAL_SUPERSEDED",
                    "The approval was superseded by an edited request.",
                    Some(id),
                ))
            }
            ApprovalStatus::Pending => {
                return Err(ApprovalError::new(
                    "APPROVAL_REQUIRED",
                    "Explicit approval is required.",
                    Some(id),
                ))
            }
        }
        if record.project_root != root {
            return Err(ApprovalError::new(
                "APPROVAL_ROOT_MISMATCH",
                "The approval project root does not match.",
                Some(id),
            ));
        }
        let expected = action_hash(id, category.as_str(), root, action_type, payload);
        if record.category != *category
            || record.action_type != action_type
            || record.action_payload_hash != expected
        {
            return Err(ApprovalError::new(
                "APPROVAL_HASH_MISMATCH",
                "The action content does not match the approval.",
                Some(id),
            ));
        }
        Ok(record.clone())
    }
    pub fn consume(
        &self,
        id: &str,
        category: &ApprovalCategory,
        root: &str,
        action_type: &str,
        payload: &Value,
    ) -> Result<ApprovalRecord, ApprovalError> {
        self.verify(id, category, root, action_type, payload)?;
        self.transition(id, ApprovalStatus::Approved, ApprovalStatus::Consumed)
    }
    pub fn clear_completed(&self) -> Result<usize, ApprovalError> {
        let mut records = self.lock()?;
        let before = records.len();
        cleanup_completed(&mut records);
        Ok(before - records.len())
    }
    fn transition(
        &self,
        id: &str,
        from: ApprovalStatus,
        to: ApprovalStatus,
    ) -> Result<ApprovalRecord, ApprovalError> {
        let mut records = self.lock()?;
        expire_locked(&mut records);
        let record = find_mut(&mut records, id)?;
        if record.status != from {
            return Err(ApprovalError::invalid_transition(id));
        }
        record.status = to;
        Ok(record.clone())
    }
    fn lock(&self) -> Result<std::sync::MutexGuard<'_, VecDeque<ApprovalRecord>>, ApprovalError> {
        self.0.lock().map_err(|_| ApprovalError::unknown())
    }
}
fn policy(category: &ApprovalCategory) -> ApprovalPolicyDecision {
    let risk = match category {
        ApprovalCategory::FileDelete
        | ApprovalCategory::GitWrite
        | ApprovalCategory::ExternalSystemWrite => ApprovalRisk::Critical,
        ApprovalCategory::CodexExecution
        | ApprovalCategory::FileWrite
        | ApprovalCategory::ExternalApiPaid => ApprovalRisk::High,
        ApprovalCategory::ProjectStateChange
        | ApprovalCategory::SettingsSensitive
        | ApprovalCategory::FutureToolExecution => ApprovalRisk::Medium,
    };
    ApprovalPolicyDecision {
        approval_required: true,
        expires_in_ms: if risk == ApprovalRisk::Critical {
            CRITICAL_EXPIRY_MS
        } else {
            DEFAULT_EXPIRY_MS
        },
        requires_explicit_phrase: if risk == ApprovalRisk::Critical {
            Some("CRITICAL ACTION".into())
        } else {
            None
        },
        warnings: if *category == ApprovalCategory::CodexExecution {
            vec!["Codex is write-capable inside the approved project root.".into()]
        } else {
            vec![]
        },
        effective_risk: risk,
    }
}
fn validate_input(input: &ApprovalCreateInput) -> Result<(), ApprovalError> {
    if input.id.trim().is_empty()
        || input.title.trim().is_empty()
        || input.source.trim().is_empty()
        || input.project_root.trim().is_empty()
        || input.action_type.trim().is_empty()
    {
        return Err(ApprovalError::new(
            "APPROVAL_INVALID",
            "The approval request is incomplete.",
            Some(&input.id),
        ));
    }
    if input
        .metadata
        .iter()
        .any(|(k, v)| is_secret_key(k) || is_secret_value(v) || k.len() > 100 || v.len() > 1000)
    {
        return Err(ApprovalError::new(
            "APPROVAL_INVALID",
            "Approval metadata contains prohibited or oversized content.",
            Some(&input.id),
        ));
    }
    Ok(())
}
fn is_secret_key(value: &str) -> bool {
    let value = value.to_ascii_lowercase();
    [
        "api_key",
        "apikey",
        "token",
        "password",
        "secret",
        "authorization",
        "credential",
    ]
    .iter()
    .any(|term| value.contains(term))
}
fn is_secret_value(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    lower.contains("bearer ")
        || lower.contains("api_key=")
        || lower.contains("password=")
        || value
            .split_whitespace()
            .any(|word| word.starts_with("sk-") && word.len() > 12)
}
fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|v| v.as_millis())
        .unwrap_or(0)
}
fn expire_locked(records: &mut VecDeque<ApprovalRecord>) {
    let now = now_ms();
    for record in records.iter_mut() {
        if matches!(
            record.status,
            ApprovalStatus::Pending | ApprovalStatus::Approved
        ) && now >= record.expires_at_ms
        {
            record.status = ApprovalStatus::Expired
        }
    }
}
fn cleanup_completed(records: &mut VecDeque<ApprovalRecord>) {
    records.retain(|r| matches!(r.status, ApprovalStatus::Pending | ApprovalStatus::Approved))
}
fn find_mut<'a>(
    records: &'a mut VecDeque<ApprovalRecord>,
    id: &str,
) -> Result<&'a mut ApprovalRecord, ApprovalError> {
    records
        .iter_mut()
        .find(|r| r.id == id)
        .ok_or_else(|| ApprovalError::not_found(id))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn input(id: &str) -> ApprovalCreateInput {
        ApprovalCreateInput {
            id: id.into(),
            category: ApprovalCategory::CodexExecution,
            title: "Task".into(),
            description: "Description".into(),
            reason: "User requested".into(),
            source: "codex_execution".into(),
            project_root: "root".into(),
            action_type: "execute".into(),
            action_payload: serde_json::json!({"requestId":"r1","taskTitle":"Task","taskPrompt":"Prompt"}),
            metadata: Default::default(),
        }
    }
    #[test]
    fn lifecycle_binding_and_single_use() {
        let r = ApprovalRegistry::default();
        let record = r.create(input("a1")).unwrap();
        assert_eq!(record.status, ApprovalStatus::Pending);
        r.approve("a1").unwrap();
        let payload = input("a1").action_payload;
        r.consume(
            "a1",
            &ApprovalCategory::CodexExecution,
            "root",
            "execute",
            &payload,
        )
        .unwrap();
        assert_eq!(
            r.consume(
                "a1",
                &ApprovalCategory::CodexExecution,
                "root",
                "execute",
                &payload
            )
            .unwrap_err()
            .code,
            "APPROVAL_ALREADY_USED"
        );
    }
    #[test]
    fn wrong_hash_and_root_fail() {
        let r = ApprovalRegistry::default();
        r.create(input("a1")).unwrap();
        r.approve("a1").unwrap();
        assert_eq!(
            r.verify(
                "a1",
                &ApprovalCategory::CodexExecution,
                "other",
                "execute",
                &input("a1").action_payload
            )
            .unwrap_err()
            .code,
            "APPROVAL_ROOT_MISMATCH"
        );
        assert_eq!(
            r.verify(
                "a1",
                &ApprovalCategory::CodexExecution,
                "root",
                "execute",
                &serde_json::json!({"changed":true})
            )
            .unwrap_err()
            .code,
            "APPROVAL_HASH_MISMATCH"
        );
    }
    #[test]
    fn rejection_cancel_supersede_and_invalid_transitions() {
        let r = ApprovalRegistry::default();
        r.create(input("reject")).unwrap();
        r.reject("reject").unwrap();
        assert!(r.approve("reject").is_err());
        r.create(input("cancel")).unwrap();
        r.cancel("cancel").unwrap();
        r.create(input("edit")).unwrap();
        r.approve("edit").unwrap();
        r.supersede("edit").unwrap();
        assert_eq!(
            r.verify(
                "edit",
                &ApprovalCategory::CodexExecution,
                "root",
                "execute",
                &input("edit").action_payload
            )
            .unwrap_err()
            .code,
            "APPROVAL_SUPERSEDED"
        );
    }
    #[test]
    fn expiry_and_cleanup() {
        let r = ApprovalRegistry::default();
        r.create(input("a1")).unwrap();
        r.0.lock().unwrap()[0].expires_at_ms = 0;
        assert_eq!(r.get("a1").unwrap().status, ApprovalStatus::Expired);
        assert_eq!(r.clear_completed().unwrap(), 1);
    }
    #[test]
    fn bound_and_duplicate_prevention() {
        let r = ApprovalRegistry::default();
        let first = r.create(input("a1")).unwrap();
        let duplicate = r.create(input("a2")).unwrap();
        assert_eq!(first.id, duplicate.id);
        for n in 1..MAX_APPROVAL_RECORDS {
            let mut value = input(&format!("id-{n}"));
            value.action_payload = serde_json::json!({"n":n});
            r.create(value).unwrap();
        }
        let mut overflow = input("overflow");
        overflow.action_payload = serde_json::json!({"overflow":true});
        assert_eq!(
            r.create(overflow).unwrap_err().code,
            "APPROVAL_REGISTRY_FULL"
        );
    }
}
