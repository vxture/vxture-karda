import test from 'node:test';
import assert from 'node:assert/strict';
import {InventoryAcknowledgementFence,inventoryFailureCode} from './inventory-recovery';
test('a newer confirmed snapshot wakes another runtime exactly once, without treating pending or old snapshots as recovery',()=>{
 const f=new InventoryAcknowledgementFence();let resets=0;const reset=()=>resets++;
 f.observe('stable',new Date(1000),reset);
 f.observe('stable',null,reset);
 f.observe('stable',new Date(1000),reset);
 f.observe('stable',new Date(999),reset);
 f.observe('beta',new Date(2000),reset);
 assert.equal(resets,0);
 f.observe('stable',new Date(2000),reset);
 f.observe('stable',new Date(2000),reset);
 assert.equal(resets,1);
 f.observe('stable',new Date(NaN),reset);assert.equal(resets,1);
});
test('inventory logs retain only allowlisted protocol errors, never credentials or remote error text',()=>{
 assert.equal(inventoryFailureCode(new Error('REPORTER_REVOKED')),'REPORTER_REVOKED');
 assert.equal(inventoryFailureCode(new Error('inventory_ticket_invalid')),'inventory_ticket_invalid');
 assert.equal(inventoryFailureCode(new Error('Bearer secret remote response')),'inventory_unavailable');
 assert.equal(inventoryFailureCode({message:'REPORTER_REVOKED'}),'inventory_unavailable');
});
