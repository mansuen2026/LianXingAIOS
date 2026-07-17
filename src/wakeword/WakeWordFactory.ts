import { WakeWordService } from "./WakeWordService";
import { WindowsLocalWakeWordProvider } from "./WindowsLocalWakeWordProvider";

export class WakeWordFactory {
  static create(acknowledge: () => Promise<void>): WakeWordService {
    return new WakeWordService(new WindowsLocalWakeWordProvider(), acknowledge);
  }
}
