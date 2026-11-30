/** A successful recovery in another Next runtime must wake this worker's revoked client. */
export class InventoryAcknowledgementFence {
  private confirmed = new Map<string, number>();
  observe(scopeId: string, confirmedAt: Date | null, reset: () => void): void {
    if (!confirmedAt) return;
    const at = confirmedAt.getTime();
    if (!Number.isFinite(at)) return;
    const previous = this.confirmed.get(scopeId);
    if (previous !== undefined && at > previous) reset();
    if (previous === undefined || at > previous) this.confirmed.set(scopeId, at);
  }
}
export function inventoryFailureCode(error: unknown): string {
  const code = error instanceof Error ? error.message : '';
  return /^(inventory_[a-z0-9_]+|METERING_PROFILE_DISABLED|REPORTER_REVOKED|REPORTER_SCOPE_MISMATCH|GAUGE_SNAPSHOT_CONFLICT)$/.test(code) ? code : 'inventory_unavailable';
}
