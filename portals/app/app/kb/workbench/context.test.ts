import test from 'node:test';
import assert from 'node:assert/strict';
import {knowledgeRealm,knowledgeHref,workbenchEndpoint} from './context';
import {legacyKnowledgeTarget} from './legacy';
test('workbench identity intent is explicit, never coerced into another realm',()=>{for(const bad of [undefined,'admin','owner','service',{},['workforce']])assert.equal(knowledgeRealm(bad),null);assert.equal(workbenchEndpoint('workforce','core'),'/api/knowledge/workbench/workforce/core');assert.equal(knowledgeRealm('customer'),'customer');assert.equal(workbenchEndpoint('customer','supply','abc'),'/api/knowledge/workbench/customer/abc/supply');});
test('legacy navigation keeps exact identifiers and cannot become an external redirect',()=>{assert.equal(legacyKnowledgeTarget('(portal)/assets/[kbId]/graph/page.tsx','customer',{task:'t',from:'https://bad.invalid'},{kbId:'k'}),'/knowledge/libraries/k/graph?task=t&semantic=graph&as=customer');assert.equal(legacyKnowledgeTarget('operations/knowledge/page.tsx','workforce',{id:'k'}),'/knowledge/libraries?id=k&as=workforce');assert.ok(knowledgeHref('workforce','//bad.invalid').startsWith('/knowledge/'));});
