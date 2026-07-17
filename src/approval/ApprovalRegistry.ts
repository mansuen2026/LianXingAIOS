import { invoke } from "@tauri-apps/api/core";
import type { ApprovalCreateInput,ApprovalRecord } from "./ApprovalTypes";
export class ApprovalRegistry {
 create(input:ApprovalCreateInput):Promise<ApprovalRecord>{return invoke("approval_create",{input});}
 get(approvalId:string):Promise<ApprovalRecord>{return invoke("approval_get",{input:{approvalId}});}
 list():Promise<ApprovalRecord[]>{return invoke("approval_list");}
 approve(approvalId:string):Promise<ApprovalRecord>{return invoke("approval_approve",{input:{approvalId}});}
 reject(approvalId:string):Promise<ApprovalRecord>{return invoke("approval_reject",{input:{approvalId}});}
 cancel(approvalId:string):Promise<ApprovalRecord>{return invoke("approval_cancel",{input:{approvalId}});}
 supersede(approvalId:string):Promise<ApprovalRecord>{return invoke("approval_supersede",{input:{approvalId}});}
 clearCompleted():Promise<number>{return invoke("approval_clear_completed");}
}
