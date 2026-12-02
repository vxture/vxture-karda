import test from "node:test";
import assert from "node:assert/strict";
import { NAV_ITEMS, NAV_SECTIONS, activeNavKey, portalDestination, portalNavActive } from "./nav";

test("a sub-view outside its domain's href prefix still activates that domain", () => {
  // /tools and /bench sit under 供给通道 but do not start with /channels.
  // Matching on the domain href alone would leave the nav showing NO active
  // domain on exactly the two pages batch 13 built for agent developers.
  assert.equal(activeNavKey("/tools"), "channels");
  assert.equal(activeNavKey("/bench"), "channels");
  assert.equal(activeNavKey("/channels"), "channels");
});

test("a sub-view under its own prefix still works", () => {
  assert.equal(activeNavKey("/evaluation/queue"), "evaluation");
  assert.equal(activeNavKey("/pipeline/tasks"), "pipeline");
});

test('"/" matches only exactly - every path would otherwise start with it', () => {
  assert.equal(activeNavKey("/"), "home");
});

test("an asset page activates 知识资产, not 首页 (KD-214 split them)", () => {
  // Before the split `/` WAS the asset overview, so `/assets/abc` deliberately
  // activated nothing - there was no asset domain entry to light up. Now there
  // is one, and a detail page belongs to it.
  assert.equal(activeNavKey("/assets"), "overview");
  assert.equal(activeNavKey("/assets/abc"), "overview");
  assert.equal(activeNavKey("/assets/new"), "overview");
});

test("an unknown path activates nothing rather than guessing", () => {
  assert.equal(activeNavKey("/nope"), null);
});

test("every sub-item href resolves back to its own domain", () => {
  // A sub-item pointing somewhere that activates a DIFFERENT domain would make
  // the nav highlight jump when the user follows it.
  for (const item of NAV_ITEMS) {
    for (const sv of item.sub ?? []) {
      assert.equal(activeNavKey(sv.href), item.key, `${sv.href} activates the wrong domain`);
    }
  }
});

test("every domain's own href activates itself", () => {
  for (const item of NAV_ITEMS) {
    assert.equal(activeNavKey(item.href), item.key);
  }
});

test('original full directory stays intact and each knowledge entry has an exact destination',()=>{assert.equal(NAV_SECTIONS.length,4);assert.equal(NAV_SECTIONS.reduce((n,s)=>n+s.items.length,0),20);for(const realm of ['customer','workforce'] as const){const links=NAV_SECTIONS.flatMap(s=>s.items.map(i=>portalDestination(i.key,realm,{id:'library-1'})));assert.equal(new Set(links).size,links.length);for(const href of links){assert.equal(portalNavActive(href,href),true);for(const other of links.filter(x=>x!==href))assert.equal(portalNavActive(href,other),false,href+' versus '+other);}}});
test('knowledge destinations retain realm/library and distinguish service modes and production sections',()=>{const c=new URL(portalDestination('context','workforce',{id:'library-1'}),'https://example.test');assert.equal(c.searchParams.get('as'),'workforce');assert.equal(c.searchParams.get('mode'),'context');assert.equal(c.searchParams.get('id'),'library-1');assert.equal(c.searchParams.get('entry'),'context');assert.match(portalDestination('multimodal','customer'),/production=sources/);assert.match(portalDestination('subscriptions','customer'),/semantic=subscriptions/);assert.match(portalDestination('queue','customer'),/^\/evaluation\/queue$/);assert.match(portalDestination('queue','workforce'),/^\/knowledge\/evaluation\/queue/);});
