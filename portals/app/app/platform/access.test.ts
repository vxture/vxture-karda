import {test} from "node:test";
import assert from "node:assert/strict";
import {parseProductAccess} from "./access";
const context={orgId:"o",workspaceId:"w"};
test("product assignment response is scoped to exact user, product and workspace", () => {
  const obo = { ...context, subject: "usr", subjectToken: "private" };
  const raw = { product: "karda", subject: "usr", org_id: "o", workspace_id: "w", allowed: true };
  assert.equal(parseProductAccess(raw, obo), true);
  assert.equal(parseProductAccess({ ...raw, allowed: false }, obo), false);
  for (const change of [{ subject: "other" }, { workspace_id: "other" }, { product: "arda" }, { allowed: "true" }]) {
    assert.throws(() => parseProductAccess({ ...raw, ...change }, obo));
  }
});
