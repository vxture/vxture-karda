import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TOOLS,
  manifest,
  toolByName,
  checkMode,
  requiresUser,
  PROTOCOL_VERSION,
} from "./catalog";
import { callerFromClaims, rejectsInternalAuthHeader, type S2sClaims } from "./s2s";

// --- catalog -----------------------------------------------------------------

test("the tool surface is exactly these twenty-two karda.* tools", () => {
  // The descriptor list IS the published contract (/.well-known/vxture-tools),
  // so adding to it has to be a deliberate act rather than a side effect. This
  // test is the thing that makes it one.
  assert.deepEqual(
    TOOLS.map((t) => t.name).sort(),
    [
      "karda.ask",
      "karda.attach_kb",
      "karda.create_entry",
      "karda.create_kb",
      "karda.detach_kb",
      "karda.find_entity",
      "karda.get_context",
      "karda.browse",
      "karda.get_evidence",
      "karda.knowledge_contribution",
    "karda.knowledge_package",
    "karda.knowledge_service",
    "karda.knowledge_supply",
    "karda.knowledge_subscription",
    "karda.knowledge_sync",
    "karda.topic_knowledge", "karda.visual_knowledge",
    "karda.published_search",
      "karda.list_kbs",
      "karda.search",
      "karda.source_search",
      "karda.write_document",
    ].sort(),
  );
});

test("browse IS metered - taking no query does not make it cheaper", () => {
  // It reads the corpus and returns content. If anything it deserves metering
  // more than the others: it is the one tool a caller can simply loop.
  const b = TOOLS.find((x) => x.name === "karda.browse");
  assert.ok(b);
  assert.equal(b.metering.kind, "per_call");
  assert.equal(b.mode, "obo_or_service");
});

test("get_context is NOT metered - it reads around a citation already paid for", () => {
  // Safe to leave unmetered only because the caller picks the window's WIDTH and
  // never its position: the anchor is always the citation. Turn that into a
  // caller-chosen offset and this becomes an unmetered document-read API.
  const ctx = TOOLS.find((x) => x.name === "karda.get_context");
  assert.ok(ctx);
  assert.equal(ctx.metering.kind, "none");
});

test("find_entity IS metered, get_evidence is not - the difference is what the call is", () => {
  // get_evidence checks an answer the caller already paid for; charging for a
  // check would put a price on verification. find_entity is a fresh question
  // against the corpus - the same work search does, priced the same way.
  const find = TOOLS.find((x) => x.name === "karda.find_entity");
  assert.ok(find);
  assert.equal(find.metering.kind, "per_call");
  assert.equal(find.mode, "obo_or_service");
});

test("get_evidence is NOT metered - checking an answer must not carry a price", () => {
  // The follow-up an agent makes to verify an answer it was already charged
  // for. Billing the check would put a price on verification, which is the one
  // behaviour a knowledge platform should be making free.
  const t = TOOLS.find((x) => x.name === "karda.get_evidence");
  assert.ok(t);
  assert.equal(t.metering.kind, "none");
  assert.equal(t.mode, "obo_or_service", "reading provenance is a read, like search");
});

test("writes and the initial published package adapter require OBO", () => {
  const oboOnly = TOOLS.filter((t) => t.mode === "obo_only").map((t) => t.name).sort();
  assert.deepEqual(oboOnly, [
    "karda.attach_kb",
    "karda.create_entry",
    "karda.create_kb",
    "karda.detach_kb",
    "karda.knowledge_contribution",
    "karda.knowledge_package",
    "karda.knowledge_service",
    "karda.knowledge_subscription",
    "karda.knowledge_sync",
    "karda.published_search",
    "karda.source_search",
    "karda.topic_knowledge",
    "karda.visual_knowledge",
    "karda.write_document",
  ]);
  assert.equal(toolByName("karda.search")!.mode, "obo_or_service");
  assert.equal(toolByName("karda.ask")!.mode, "obo_or_service");
  assert.equal(toolByName("karda.list_kbs")!.mode, "obo_or_service");
});

test("metering matches the design: search/ask per_call, write/entry per_doc, rest none", () => {
  assert.deepEqual(toolByName("karda.search")!.metering, { kind: "per_call", metric: "karda.search" });
  assert.deepEqual(toolByName("karda.write_document")!.metering, { kind: "per_doc", metric: "karda.ingest" });
  assert.deepEqual(toolByName("karda.create_entry")!.metering, { kind: "per_doc", metric: "karda.ingest" });
  assert.equal(toolByName("karda.list_kbs")!.metering.kind, "none");
  assert.equal(toolByName("karda.create_kb")!.metering.kind, "none");
});

test("every descriptor declares knowledge_base asset type", () => {
  for (const t of TOOLS) assert.deepEqual(t.authz.asset_types, ["knowledge_base"]);
});

test("manifest carries the protocol version and every tool", () => {
  const m = manifest();
  assert.equal(m.protocol_version, PROTOCOL_VERSION);
  assert.equal(m.tools.length, TOOLS.length);
});

// --- mode gate: the OBO-only rule -------------------------------------------

test("an OBO-only tool refuses a service call with access_denied", () => {
  const write = toolByName("karda.write_document")!;
  const denied = checkMode(write, "service");
  assert.ok(!denied.allowed && /access_denied/.test(denied.reason));
  // ...but allows an OBO call
  assert.deepEqual(checkMode(write, "obo"), { allowed: true });
});

test("a read tool allows both modes", () => {
  const search = toolByName("karda.search")!;
  assert.deepEqual(checkMode(search, "service"), { allowed: true });
  assert.deepEqual(checkMode(search, "obo"), { allowed: true });
});

test("requiresUser tracks the OBO-only tools", () => {
  assert.ok(requiresUser(toolByName("karda.create_kb")!));
  assert.ok(!requiresUser(toolByName("karda.search")!));
});

// --- S2S caller context ------------------------------------------------------

const claims = (over: Partial<S2sClaims> = {}): S2sClaims => ({
  iss: "https://accounts.vxture.com",
  aud: "karda",
  act: { sub: "runa" },
  org_id: "org_1",
  workspace_id: "ws_1",
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 300,
  scope: "tool:karda",
  mode: "service",
  ...over,
});

test("a token with no act.sub is a misused user token and is rejected", () => {
  const r = callerFromClaims(claims({ act: undefined }));
  assert.ok(!r.ok && r.status === 401 && /act\.sub/.test(r.error));
});

test("OBO and service modes require consistent explicit claims", () => {
  const obo = callerFromClaims(claims({ sub: "usr_9", mode: "obo" }));
  assert.ok(obo.ok && obo.caller.mode === "obo" && obo.caller.user === "usr_9");

  const service = callerFromClaims(claims({ sub: undefined }));
  assert.ok(service.ok && service.caller.mode === "service" && service.caller.user === null);
});

test("the caller product comes from act.sub, org/ws from the token", () => {
  const r = callerFromClaims(claims({ act: { sub: "atlas" }, org_id: "o", workspace_id: "w" }));
  assert.ok(r.ok);
  assert.equal(r.caller.callerProduct, "atlas");
  assert.equal(r.caller.org, "o");
  assert.equal(r.caller.workspace, "w");
});

test("an x-vxture-internal-auth header is refused on the tool surface", () => {
  const withHeader = new Headers({ "x-vxture-internal-auth": "shared-secret" });
  assert.ok(rejectsInternalAuthHeader(withHeader), "the shared platform secret is not a P2P credential");
  const without = new Headers();
  assert.ok(!rejectsInternalAuthHeader(without));
});

test("S2S refuses wrong scope, inconsistent mode, delegated and overlong tickets", () => {
  for (const change of [{ scope: "mgmt:karda" }, { sub: "usr" }, { mode: undefined },
    { delegated: true }, { delegated: false }, { workspace_id: undefined }, { aud: "atlas" },
    { iat: 1, exp: 9999999999 }]) {
    assert.equal(callerFromClaims(claims(change)).ok, false);
  }
});
