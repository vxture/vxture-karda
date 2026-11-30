import {operationsRunos} from './operations-runos';
import {binding,serviceTaskActor,employeeModel,employeeRunos} from './execution';
import {operationsModel} from './operations-model';
import {executionClient} from '../../operations/lib/execution-client';
import {scoped} from './repository';
import {coreConfig} from '../configuration/runtime';
import { productionCommand } from './production';
import { randomUUID } from 'node:crypto';
/** Short bounded passes; only encrypted job pointers are visible before admission. */
import { corePool } from './repository';
import { backgroundActor } from './actors';
import { delegation, delegator, open } from './delegation';
import { runTask } from './production-worker';
let busy = false, started = false;
export async function unifiedProductionPass() { if (busy || !process.env.DATABASE_URL)
    return; busy = true; const pool = corePool(); try {
    const services=(await pool.query('SELECT * FROM karda_kb.core_pending_execution_tasks()')).rows;
    const jobs = [...services,...(await pool.query('SELECT * FROM karda_kb.core_pending_tasks()')).rows.filter(j=>!services.some(s=>s.id===j.id)), ...(await pool.query('SELECT *,true AS schedule FROM karda_kb.core_due_sync()')).rows];
    let completed = 0;
    for (const j of jobs) {
        try {
            const bound=j.execution_binding?binding(j.id,j.kb_id,j.execution_binding):null;
            if(bound){const actor=await serviceTaskActor(bound,executionClient(),pool);const r=await runTask(actor,j.kb_id,j.id,{automatic:true,operations:operationsModel(executionClient(),async()=>({task_grant_id:bound.grant.id})),runos:operationsRunos(executionClient(),async()=>({task_grant_id:bound.grant.id}))},pool);if(r.done)completed++;continue;}
            const d = delegation(j.actor_realm??'workforce', j.id, j.kb_id, j.delegation_cipher), base = await backgroundActor(j.actor_realm??'workforce', j.actor_subject, d.rpsid);
            const actor = { resolve: async () => { const s = await base.resolve(); if (s.space !== d.space || s.subject !== d.subject)
                    throw Error('core_delegation_changed'); return s; } };
            const s = await actor.resolve();
            const automaticAllowed=await scoped(actor,'read',j.kb_id,async(db,s)=>(await coreConfig(db,s,j.kb_id)).values['production.automaticEnabled']);if(!automaticAllowed)continue;if (j.schedule) {
                await productionCommand(actor, { id: j.kb_id, action: 'sync', connectionId: j.connection_id, requestId: randomUUID(), note: 'Scheduled source synchronization' }, delegator(s, d.rpsid), pool);
                continue;
            }
            const r = await runTask(actor, j.kb_id, j.id, { automatic:true,...(s.kind==='platform'?{operations:employeeModel(actor,j.kb_id,j.id,{sub:s.subject,rpsid:d.rpsid},pool),runos:employeeRunos(actor,j.kb_id,j.id,{sub:s.subject,rpsid:d.rpsid},pool)}:{}),delegate: delegator(s, d.rpsid), secret: (id, cipher) => String(open(j.actor_realm, 'connection:' + id, cipher)) }, pool);
            if (r.done)
                completed++;
        }
        catch {
            await pool.query(j.execution_binding?'SELECT karda_kb.core_block_execution_task($1,$2)':'SELECT karda_kb.core_block_task($1,$2)', [j.id, j.execution_binding??j.delegation_cipher]).catch(() => { });
        }
    }
    return { completed };
}
finally {
    busy = false;
} }
export function startUnifiedProduction() { if (started)
    return; started = true; setTimeout(() => void unifiedProductionPass().catch(() => { }), 5000).unref(); setInterval(() => void unifiedProductionPass().catch(() => { }), 10000).unref(); }
