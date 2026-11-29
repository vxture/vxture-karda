import {validateAssociation,type PlatformAuthority} from './authority';
export type PageAccess={state:'allowed';actor:{sub:string;rpsid:string}}|{state:'login'|'denied'|'unavailable'};
/** Resolve real employee session AND current product eligibility before rendering any shell. */
export async function resolvePageAccess(deps:{actor():Promise<{sub:string;rpsid:string}>;authority(actor:{sub:string;rpsid:string}):PlatformAuthority}):Promise<PageAccess>{
 try{const actor=await deps.actor(),authority=deps.authority(actor);validateAssociation(await authority.access(),actor.sub,authority.environment);return{state:'allowed',actor};}
 catch(e){const code=e instanceof Error?e.message:'';if(code==='operations_unauthenticated')return{state:'login'};if(['operations_not_associated','operations_forbidden'].includes(code))return{state:'denied'};return{state:'unavailable'};}
}
