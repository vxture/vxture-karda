import { test } from "node:test";
import assert from "node:assert/strict";
import { accessEventUpdate, parseAccessEvent } from "./protocol";

test("browser invalidations have a bounded non-authoritative vocabulary", () => {
  assert.deepEqual(parseAccessEvent('{"type":"revoked"}'), { type: "revoked" });
  const message = { type: "ready", revision: "0", context: "a".repeat(64) };
  assert.deepEqual(parseAccessEvent(JSON.stringify(message)), message);
  for (const bad of [null, {}, { ...message, type: "grant" }, { ...message, context: "workspace-secret" }, { ...message, revision: "NaN" }]) {
    assert.throws(() => parseAccessEvent(JSON.stringify(bad)));
  }
  assert.throws(() => parseAccessEvent("x".repeat(2049)));
});


test('business invalidations never masquerade as a changed identity scope',()=>{
 const previous={context:'a'.repeat(64),revision:'4'};
 assert.equal(accessEventUpdate(null,{type:'ready',...previous}),'recheck');
 assert.equal(accessEventUpdate(previous,{type:'ready',...previous}),'unchanged');
 assert.equal(accessEventUpdate(previous,{type:'changed',...previous,revision:'5'}),'recheck');
});
test('identity changes and explicit revocation still discard the old workspace',()=>{
 const previous={context:'a'.repeat(64),revision:'4'};
 assert.equal(accessEventUpdate(previous,{type:'changed',context:'b'.repeat(64),revision:'4'}),'identity-changed');
 assert.equal(accessEventUpdate(previous,{type:'revoked'}),'revoked');
});
