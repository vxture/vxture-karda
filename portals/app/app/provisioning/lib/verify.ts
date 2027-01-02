import { verifyProvisioningSignature } from '@vxturestudio/app-framework-server';

// Provisioning webhook signature verification (product_200 section 4, 080-rp
// section 4). Stripe-style, over the RAW request bytes (never re-serialize):
//   header  X-Vxture-Signature: t=<unix_ts>,v1=<hex>[,v1=<hex>]
//   payload "{t}.{raw_body}"
//   v1 = hex(HMAC_SHA256(secret, payload))
// Constant-time compare; timestamp within +/-300s (replay). Rotation: the
// platform may sign with the current OR next secret; try each provided secret
// against each provided v1, any match accepts.

const TOLERANCE_SECONDS = 300;

export interface ParsedSignature {
  t: number;
  v1: string[];
}

export function parseSignatureHeader(header: string | null): ParsedSignature | null {
  if (!header) return null;
  let t: number | null = null;
  const v1: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key === "t") {
      if (t !== null || !/^\d+$/.test(val)) return null;
      t = Number(val);
    }
    else if (key === "v1") v1.push(val);
  }
  if (t === null || !Number.isSafeInteger(t) || v1.length === 0) return null;
  return { t, v1 };
}

/**
 * Verify a raw-body webhook signature against one or more secrets (rotation).
 * `nowSeconds` is injectable for tests.
 */
export function verifySignature(
  rawBody: string,
  header: string | null,
  secrets: string[],
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  return verifyProvisioningSignature(Buffer.from(rawBody, 'utf8'), header, secrets.filter(Boolean), nowSeconds);
}

/** Secrets for verification: current PROVISION_WEBHOOK_SECRET + optional _NEXT (rotation). */
export function webhookSecrets(): string[] {
  return [process.env.PROVISION_WEBHOOK_SECRET, process.env.PROVISION_WEBHOOK_SECRET_NEXT].filter(
    (s): s is string => Boolean(s),
  );
}
