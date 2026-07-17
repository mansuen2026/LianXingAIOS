import type { SettingsRuntime } from "./SettingsTypes";
import { SettingsService } from "./SettingsService";
export class SettingsFactory { static create(runtime: SettingsRuntime) { return new SettingsService(runtime); } }
