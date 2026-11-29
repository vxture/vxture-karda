import test from 'node:test';
import assert from 'node:assert/strict';
import {dispatchPublicJobs,publicJobPass} from './worker';
test('T1 cutover: no old public dispatcher can consume or mutate queued jobs',async()=>{let called=false;const result=await dispatchPublicJobs({pool:{connect:async()=>{called=true;throw Error('must not query legacy queue')}} as never,secret:'fixture',resolve:async()=>{called=true;return null},now:()=>0,run:async()=>{called=true;return{done:true}}});assert.equal(called,false);assert.equal(result.completed,0);assert.equal(result.reason,'unified_pipeline_pending_T2');assert.equal((await publicJobPass()).reason,'unified_pipeline_pending_T2');});
