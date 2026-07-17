use serde_json::Value;
use sha2::{Digest, Sha256};

pub fn action_hash(
    id: &str,
    category: &str,
    root: &str,
    action_type: &str,
    payload: &Value,
) -> String {
    digest(&format!(
        "{id}\n{category}\n{root}\n{action_type}\n{}",
        canonical(payload)
    ))
}
pub fn content_hash(category: &str, root: &str, action_type: &str, payload: &Value) -> String {
    digest(&format!(
        "{category}\n{root}\n{action_type}\n{}",
        canonical(payload)
    ))
}
fn digest(value: &str) -> String {
    format!("{:x}", Sha256::digest(value.as_bytes()))
}
fn canonical(value: &Value) -> String {
    match value {
        Value::Null => "null".into(),
        Value::Bool(v) => v.to_string(),
        Value::Number(v) => v.to_string(),
        Value::String(v) => serde_json::to_string(v).unwrap_or_default(),
        Value::Array(values) => format!(
            "[{}]",
            values.iter().map(canonical).collect::<Vec<_>>().join(",")
        ),
        Value::Object(values) => {
            let mut keys = values.keys().collect::<Vec<_>>();
            keys.sort();
            format!(
                "{{{}}}",
                keys.into_iter()
                    .map(|key| format!(
                        "{}:{}",
                        serde_json::to_string(key).unwrap_or_default(),
                        canonical(&values[key])
                    ))
                    .collect::<Vec<_>>()
                    .join(",")
            )
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stable_and_content_sensitive() {
        let a = serde_json::json!({"b":2,"a":1});
        let b = serde_json::json!({"a":1,"b":2});
        assert_eq!(
            action_hash("id", "codex_execution", "root", "execute", &a),
            action_hash("id", "codex_execution", "root", "execute", &b)
        );
        assert_ne!(
            action_hash("id", "codex_execution", "root", "execute", &a),
            action_hash("id", "codex_execution", "other", "execute", &a)
        );
    }
}
