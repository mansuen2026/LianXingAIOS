export type SuggestionCategory =
  | "Project"
  | "Task"
  | "Reminder"
  | "Conversation"
  | "Memory"
  | "Knowledge"
  | "System";

export type SuggestionPriority = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

export type SuggestionState = "pending" | "shown" | "dismissed" | "accepted" | "expired";

export interface SuggestionInput {
  category: SuggestionCategory;
  priority: SuggestionPriority;
  title: string;
  description: string;
  reason: string;
  source: string;
  expiresAt?: string;
}

export interface SuggestionSnapshot extends SuggestionInput {
  id: string;
  state: SuggestionState;
  createdAt: string;
}

export interface ProactiveTaskContext {
  id: string;
  title: string;
  priority: SuggestionPriority;
  completed: boolean;
}

export interface ProactiveProjectContext {
  id: string;
  name: string;
  lastActiveAt: string;
}

export interface ProactiveMemoryContext {
  id: string;
  title: string;
  importance: SuggestionPriority;
  confirmed: boolean;
}

export interface ProactiveConversationContext {
  id: string;
  title: string;
  unfinished: boolean;
}

export interface ProactiveContext {
  tasks?: readonly ProactiveTaskContext[];
  projects?: readonly ProactiveProjectContext[];
  memories?: readonly ProactiveMemoryContext[];
  conversation?: ProactiveConversationContext;
  now?: Date;
}

export interface SuggestionCooldowns {
  LOW: number;
  NORMAL: number;
  HIGH: number;
  CRITICAL: number;
}
