/** Product lifecycle assembly. Workers retain their durable leases and fences. */
export async function startBackgroundServices(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  const { startUnifiedProduction } = await import('../kb/core/runtime');
  startUnifiedProduction();
  if (!process.env.PLATFORM_API_URL || !process.env.OIDC_CLIENT_SECRET) return;
  const starters = [
    () => import('../provisioning/lib/reconcile').then(m => m.startProvisioningReconciliation()),
    () => import('../usage/lib/worker').then(m => m.startUsageWorker()),
    () => import('../events/outbox').then(m => m.startAccessOutbox()),
    () => import('../kb/storage/worker').then(m => m.startStorageRecovery()),
    () => import('../kb/push/runtime').then(m => m.startPushDispatch()),
    () => import('../kb/graph/runtime').then(m => m.startGraphDispatch()),
  ];
  for (const start of starters) await start();
}
