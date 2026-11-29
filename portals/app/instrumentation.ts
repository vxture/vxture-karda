// Node-only long-running service hooks; no schema writes or browser polling.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (process.env.NEXT_PHASE === "phase-production-build") return;
    if(process.env.DATABASE_URL){const {startUnifiedProduction}=await import("./app/kb/core/runtime");startUnifiedProduction();const {startPublicJobDispatch}=await import("./app/operations/lib/worker");startPublicJobDispatch();}
    if (!process.env.PLATFORM_API_URL
      || !process.env.OIDC_CLIENT_SECRET || !process.env.DATABASE_URL) return;
    const { startProvisioningReconciliation } = await import("./app/provisioning/lib/reconcile");
    startProvisioningReconciliation();
    const { startUsageWorker } = await import("./app/usage/lib/worker");
    startUsageWorker();
    const { startAccessOutbox } = await import("./app/events/outbox");
    startAccessOutbox();
    const { startStorageRecovery } = await import("./app/kb/storage/worker");
    startStorageRecovery();
    // Legacy independent dispatcher retired; unified production owns new work.
    // Legacy independent dispatcher retired; unified production owns new work.
    const { startPushDispatch } = await import("./app/kb/push/runtime");
    startPushDispatch();
    const {startGraphDispatch}=await import("./app/kb/graph/runtime");
    startGraphDispatch();
    // Legacy independent dispatcher retired; unified production owns new work.
    // Legacy independent dispatcher retired; unified production owns new work.
  }
}
