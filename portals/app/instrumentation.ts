/** Next starts the process; product composition owns worker assembly. */
export async function register(): Promise<void> {
  // Keep Node imports inside Next's positive runtime branch so Edge compilation excludes them.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.NEXT_PHASE === 'phase-production-build') return;
    const { startBackgroundServices } = await import('./app/composition/background');
    await startBackgroundServices();
  }
}
