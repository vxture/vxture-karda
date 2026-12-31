/** Server-owned product scope; FW owns ticket exchange and verification. */
export interface PlatformContext {
  orgId: string;
  workspaceId: string;
  subject?: string;
  subjectToken?: string;
  /** Server-owned live scope fence; never serialized or accepted from a request body. */
  assertCurrent?: () => Promise<void>;
}
