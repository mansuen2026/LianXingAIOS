import { AttentionEngine } from "./AttentionEngine";import type { CommandCenterSnapshot } from "./CommandCenterTypes";
export class CommandCenterViewModel { constructor(private readonly attention=new AttentionEngine()){} finalize(snapshot:Omit<CommandCenterSnapshot,"attention">):CommandCenterSnapshot{return{...snapshot,attention:this.attention.evaluate(snapshot)};} }
