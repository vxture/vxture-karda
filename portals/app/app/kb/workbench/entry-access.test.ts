import test from 'node:test';
import assert from 'node:assert/strict';
import {customerEntryState} from './entry-access';
import {readFileSync} from 'node:fs';
import type {AuthUser} from '../../auth/lib/claims';
const user:AuthUser={sub:'usr_test',activeOrg:'org',activeOrgType:'organization',activeWorkspace:'workspace',roles:[],accountStatus:'active',canManage:false,isWorkspaceOwner:false};
test('knowledge entry distinguishes expired authority, outage, inactive account and missing scope',()=>{assert.deepEqual(customerEntryState({available:true,user:null}),{status:200,body:{status:'anonymous'}});assert.equal(customerEntryState({available:false,user:null}).status,503);assert.equal(customerEntryState({available:true,user:{...user,accountStatus:'suspended'}}).body.status,'inactive-account');for(const missing of [{activeWorkspace:null},{activeOrg:null}])assert.equal(customerEntryState({available:true,user:{...user,...missing}}).body.status,'no-workspace');assert.equal(customerEntryState({available:true,user}).body.status,'ready');});
test('knowledge entry recovery uses the established full-width gate and preserves exact realm/deep link',()=>{const page=readFileSync('app/knowledge/[[...path]]/page.tsx','utf8');assert.ok(page.includes('ProductGate'));assert.ok(page.includes("accessEndpoint='/api/knowledge/access'"));assert.ok(page.includes("knowledgeHref(realm,path.join('/'),extra)"));assert.ok(!page.includes('当前工作身份不可用'));});
