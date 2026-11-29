/**
 * Durable native public-job dispatch with live workforce and product authority.
 * @package @karda/app
 * @layer Application
 * @category ProductOperations
 * @author AI-Generated
 * @date 2026-11-28
 */
import type {Pool} from 'pg';
import {operationsPool,withOperatorAuthority} from './access';
import {operationsConfig} from './config';
import {openDelegation} from './delegation';
import {getAuthUser,type SessionDeps} from './session';
import {getSession,rotateSession,withSessionLock,deleteSessionsBySid} from '../../auth/lib/session-store';
import {verifyToken} from '../../auth/lib/oidc';
import {checkCentralSession} from '../../auth/lib/central-session';
import {processJob,audit} from './store';
interface QueuedJob {id:string;library_id:string;created_by:string;delegation_cipher:string;revision:number;dispatch_attempt:number}
export interface DispatchDeps {pool:Pool;secret:string;resolve:(rpsid:string)=>Promise<string|null>;now:()=>number;run:typeof processJob}
/** Persist a bounded transport retry or require explicit reauthorization. */
async function postpone(deps:DispatchDeps,job:QueuedJob,code:string,transient=false){const db=await deps.pool.connect();try{await db.query('BEGIN');await db.query('SELECT pg_advisory_xact_lock(1903240,49)');const terminal=!transient||job.dispatch_attempt>=2;const changed=await db.query("UPDATE karda_kb.public_job SET state=$4::varchar,delegation_cipher=CASE WHEN $4::varchar='paused' THEN NULL ELSE delegation_cipher END,error_code=$5,dispatch_attempt=dispatch_attempt+1,next_attempt_at=now()+make_interval(secs=>$6),revision=revision+1,updated_at=now() WHERE id=$1 AND state='queued' AND mode='automatic' AND delegation_cipher IS NOT DISTINCT FROM $2 AND revision=$3 RETURNING library_id",[job.id,job.delegation_cipher,job.revision,terminal?'paused':'queued',code,30*2**job.dispatch_attempt]);if(changed.rowCount)await audit(db,'service:karda-public-jobs',terminal?'job_blocked':'job_deferred',job.library_id,'Background authority or transport check',{jobId:job.id,code,requiresReauthorization:terminal});await db.query('COMMIT');}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
/** Independent public jobs cannot run after T1 cutover. */
export async function dispatchPublicJobs(_deps:DispatchDeps){return{completed:0,paused:0,deferred:0,skipped:0,reason:'unified_pipeline_pending_T2'};}
/** Background work must not refresh a person's RP session or simulate activity. */
export const jobSessionDeps:SessionDeps={read:getSession,rotate:rotateSession,lock:withSessionLock,central:checkCentralSession,revoke:deleteSessionsBySid,verify:verifyToken,refresh:async()=>{throw Error('operations_session_renewal_required');},now:()=>Math.floor(Date.now()/1000)};
/** No legacy scheduler is registered; unified dispatch is delivered in T2. */
export async function publicJobPass(){return{reason:'unified_pipeline_pending_T2'};}
export function startPublicJobDispatch(){}
