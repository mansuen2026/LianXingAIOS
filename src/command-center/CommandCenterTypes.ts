import type { ProviderName } from "../providers/types";
import type { SpeechToTextProviderName } from "../voice/SpeechToTextProvider";

export type HealthLevel = "healthy" | "warning" | "offline" | "unknown";
export interface ProjectCommandSummary { name:string;approvedRoot:string|null;repository:string;branch:string|null;currentTask:string|null;lastActivity:string|null;overallHealth:HealthLevel;fileCount:number|null;warnings:string[];buildStatus:HealthLevel;testStatus:HealthLevel; }
export interface ConversationCommandSummary { provider:ProviderName;sessionId:string;state:string;messageCount:number;lastInteraction:string|null; }
export interface ApprovalCommandSummary { pendingCount:number;highestRisk:string|null;nextExpiry:string|null;expiredCount:number; }
export interface ExecutionCommandSummary { state:string;currentTitle:string|null;elapsedMs:number;cancelAvailable:boolean;lastCompletedTitle:string|null; }
export interface MemoryCommandSummary { provider:"persistent";health:HealthLevel;storedEntries:number|null;lastUpdate:string|null; }
export interface VoiceCommandSummary { microphone:HealthLevel;sttProvider:SpeechToTextProviderName;whisper:HealthLevel;recordingStatus:string; }
export interface HealthEntry { name:"DeepSeek"|"Whisper"|"Codex"|"SQLite"|"Memory";status:HealthLevel; }
export interface AttentionItem { id:string;priority:"critical"|"high"|"medium"|"low";title:string;detail:string; }
export interface CommandCenterSnapshot { project:ProjectCommandSummary;conversation:ConversationCommandSummary;approvals:ApprovalCommandSummary;execution:ExecutionCommandSummary;memory:MemoryCommandSummary;voice:VoiceCommandSummary;health:HealthEntry[];attention:AttentionItem[];refreshedAt:string;errors:string[]; }
export interface CommandCenterRuntime { provider:ProviderName;conversation:{sessionId:string;state:string;messageCount:number;lastInteraction:string|null};voice:{microphone:HealthLevel;sttProvider:SpeechToTextProviderName;recordingStatus:string}; }
export interface CommandCenterError { code:"COMMAND_CENTER_ERROR"|"HEALTH_UNAVAILABLE"|"PROJECT_STATUS_UNAVAILABLE"|"VOICE_UNAVAILABLE"|"MEMORY_UNAVAILABLE"|"APPROVAL_UNAVAILABLE"|"CODEX_UNAVAILABLE"|"UNKNOWN_COMMAND_CENTER_ERROR";safeMessage:string; }
