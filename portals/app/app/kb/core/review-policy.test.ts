import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDecision} from './review-policy';
import {PLATFORM_SPACE,actorKey,type AuthoritySnapshot} from './contract';
const s:AuthoritySnapshot={productOwner:true,realm:'workforce',subject:'owner',kind:'platform',space:PLATFORM_SPACE,tenant:null,workspace:null,stamp:'live',actions:{read:['*'],create:['*'],edit:['*'],source:['*'],review:['*'],publish:['*'],archive:['*'],production:['*']}};
test('explicit owner confirmation is labelled personally, never independent',()=>{
 assert.equal(reviewDecision(s,[actorKey(s)],true).reviewMode,'owner_confirmation');
 assert.throws(()=>reviewDecision(s,[actorKey(s)],false),/independent/);
 assert.equal(reviewDecision(s,['workforce:other'],false).reviewMode,'independent');
});
test('owner confirmation cannot cross tenant, workspace, collaboration or revoked authority boundaries',()=>{
 for(const patch of [{productOwner:false},{realm:'customer'},{space:'foreign'},{kind:'tenant'},{collaboration:{kb:'k',mode:'direct',contentIds:[],stamp:'x'}}])assert.throws(()=>reviewDecision({...s,...patch} as AuthoritySnapshot,[],true),/forbidden/);
});
