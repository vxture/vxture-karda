import {inventoryFailureCode} from './inventory-recovery';
import {operationsInventoryPass} from './operations';
import {operationsConfig} from '../../operations/lib/config';
import { getRawObjectStore } from "./objectstore";
import { ReservedObjectStore } from "./reservations";
import { StorageGauge } from "./gauge";
let started = false;
export function startStorageRecovery(): void {
  if (started) return;
  started = true;
  const gauge = new StorageGauge();
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const result = await new ReservedObjectStore(getRawObjectStore()).recover();
      await gauge.seedMissing();
      await gauge.retry();
      
      if (result.recovered || result.deleted || result.retained) console.info("[storage/recovery]", result);
    } catch { console.error("[storage/recovery] unavailable; reservations retained"); }
    finally { if(operationsConfig().enabled)await operationsInventoryPass().catch(error=>console.error("[storage/operations]",{code:inventoryFailureCode(error),message:"inventory retained; growth requires confirmed baseline"})); running = false; }
  };
  setTimeout(() => { void tick(); }, 5_000).unref();
  setInterval(() => { void tick(); }, 300_000).unref();
}
