import { ApprovalPolicy } from "./ApprovalPolicy";import { ApprovalRegistry } from "./ApprovalRegistry";import { ApprovalService } from "./ApprovalService";
export class ApprovalFactory {private static service:ApprovalService|null=null;static create(){return this.service??=new ApprovalService(new ApprovalRegistry(),new ApprovalPolicy());}}
