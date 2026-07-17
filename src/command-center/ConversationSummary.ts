import type { CommandCenterRuntime,ConversationCommandSummary } from "./CommandCenterTypes";
export class ConversationSummary { static create(runtime:CommandCenterRuntime):ConversationCommandSummary{return{provider:runtime.provider,...runtime.conversation};} }
