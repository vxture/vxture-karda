import test from 'node:test';
import assert from 'node:assert/strict';
import {eventAccessState} from './access-state';
test('public knowledge accepts verified identity without private maintenance admission',()=>{
 assert.deepEqual(eventAccessState({status:'ready'},true),{through:true,canRead:true});
 assert.deepEqual(eventAccessState({status:'ready'},false),{through:false,canRead:false});
 for(const status of ['anonymous','inactive-account','no-workspace','unavailable'])assert.deepEqual(eventAccessState({status},true),{through:false,canRead:false});
});
test('private workspace keeps its product gate while public consumption cannot use a dev-open verdict',()=>{
 assert.deepEqual(eventAccessState({status:'open'},false),{through:true,canRead:true});
 assert.deepEqual(eventAccessState({status:'open'},true),{through:false,canRead:false});
 assert.deepEqual(eventAccessState({status:'product-unassigned'},false),{through:false,canRead:false});
});
