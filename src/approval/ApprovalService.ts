import { ApprovalPolicy } from "./ApprovalPolicy";import { ApprovalRegistry } from "./ApprovalRegistry";import type { ApprovalCreateInput,ApprovalError,ApprovalRecord } from "./ApprovalTypes";
type Listener=(records:readonly ApprovalRecord[])=>void;
export class ApprovalService {private records:readonly ApprovalRecord[]=[];private readonly listeners=new Set<Listener>();private readonly payloads=new Map<string,unknown>();
 constructor(private readonly registry:ApprovalRegistry,private readonly policy:ApprovalPolicy){}
 subscribe(listener:Listener){this.listeners.add(listener);listener(this.records);return()=>{this.listeners.delete(listener);};}
 async requestApproval(input:ApprovalCreateInput){this.policy.evaluate({category:input.category,actionType:input.actionType,source:input.source,projectRoot:input.projectRoot,metadata:input.metadata});const record=await this.registry.create(input).catch(normalize);this.payloads.set(record.id,input.actionPayload);await this.refresh();return record;}
 async approve(id:string){const value=await this.registry.approve(id).catch(normalize);await this.refresh();return value;}
 async reject(id:string){const value=await this.registry.reject(id).catch(normalize);await this.refresh();return value;}
 async cancel(id:string){const value=await this.registry.cancel(id).catch(normalize);await this.refresh();return value;}
 async supersede(id:string){const value=await this.registry.supersede(id).catch(normalize);await this.refresh();return value;}
 async listPending(){await this.refresh();return this.records.filter(r=>r.status==="pending");}
 async listRecent(){await this.refresh();return this.records.filter(r=>r.status!=="pending");}
 verifyApproval(id:string){return this.registry.get(id).catch(normalize);}
 consumeApproval():never{throw new Error("Approval consumption is backend-only.");}
 async clearCompleted(){const count=await this.registry.clearCompleted().catch(normalize);await this.refresh();return count;}
 getPayload(id:string){return this.payloads.get(id);}
 async refresh(){this.records=await this.registry.list().catch(normalize);this.emit();return this.records;}
 private emit(){this.listeners.forEach(listener=>listener(this.records));}
}
function normalize(error:unknown):never{if(error&&typeof error==="object"&&"code" in error&&"safeMessage" in error)throw error as ApprovalError;throw{code:"UNKNOWN_APPROVAL_ERROR",safeMessage:"The approval request could not be processed safely."} satisfies ApprovalError;}
