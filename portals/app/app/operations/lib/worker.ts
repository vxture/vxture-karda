/** Retired public queue entry points remain inert for old imports. Unified production owns dispatch. */
import type {Pool} from 'pg';
import type {processJob} from './store';
export interface DispatchDeps {pool:Pool;secret:string;resolve:(rpsid:string)=>Promise<string|null>;now:()=>number;run:typeof processJob}
export async function dispatchPublicJobs(_deps:DispatchDeps){return{completed:0,paused:0,deferred:0,skipped:0,reason:'unified_pipeline_pending_T2'};}
export async function publicJobPass(){return{reason:'unified_pipeline_pending_T2'};}
export function startPublicJobDispatch(){}
