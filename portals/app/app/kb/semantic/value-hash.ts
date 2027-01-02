import { preparePublication } from "./publication";

const ZERO = "00000000-0000-0000-0000-000000000000";

/** Bounded canonical hash; the fixed envelope is only a hash domain separator. */
export function semanticValueHash(payload: unknown): string {
  return preparePublication({ kbId: ZERO, eventId: ZERO, expectedGeneration: 0,
    sourceRevision: "value-v1", reviewRevision: "value-v1", schemaRevision: "value-v1", payload }).fingerprint;
}
