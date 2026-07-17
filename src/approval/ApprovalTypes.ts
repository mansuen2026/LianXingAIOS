export type ApprovalCategory = "codex_execution"|"file_write"|"file_delete"|"git_write"|"external_api_paid"|"external_system_write"|"project_state_change"|"settings_sensitive"|"future_tool_execution";
export type ApprovalRisk = "low"|"medium"|"high"|"critical";
export type ApprovalStatus = "pending"|"approved"|"rejected"|"expired"|"consumed"|"cancelled"|"superseded";
export interface ApprovalMetadata { [key:string]:string; }
export interface ApprovalCreateInput { id:string;category:ApprovalCategory;title:string;description:string;reason:string;source:string;projectRoot:string;actionType:string;actionPayload:unknown;metadata:ApprovalMetadata; }
export interface ApprovalRecord { id:string;category:ApprovalCategory;riskLevel:ApprovalRisk;title:string;description:string;reason:string;source:string;projectRoot:string;actionType:string;actionPayloadHash:string;createdAt:string;expiresAt:string;status:ApprovalStatus;requiresReauthentication:boolean;metadata:ApprovalMetadata;warnings:string[]; }
export interface ApprovalPolicyInput { category:ApprovalCategory;actionType:string;riskLevel?:ApprovalRisk;source:string;projectRoot:string;metadata:ApprovalMetadata; }
export interface ApprovalPolicyDecision { approvalRequired:boolean;effectiveRisk:ApprovalRisk;expiresInMs:number;requiresExplicitPhrase:string|null;warnings:string[]; }
export interface ApprovalError { code:string;safeMessage:string;approvalId?:string; }
