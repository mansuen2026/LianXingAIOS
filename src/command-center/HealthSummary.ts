import type { HealthEntry,HealthLevel } from "./CommandCenterTypes";
export class HealthSummary { static create(values:{deepseek:boolean|null;whisper:boolean|null;codex:boolean|null;sqlite:boolean|null;memory:boolean|null}):HealthEntry[]{return[{name:"DeepSeek",status:level(values.deepseek)},{name:"Whisper",status:level(values.whisper)},{name:"Codex",status:level(values.codex)},{name:"SQLite",status:level(values.sqlite)},{name:"Memory",status:level(values.memory)}];} }
function level(value:boolean|null):HealthLevel{return value===true?"healthy":value===false?"offline":"unknown";}
