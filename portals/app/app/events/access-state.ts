import {isThrough,type AccessState} from '../access/types';
import {permits} from '../authz/policy';
/** Public consumption requires identity; private maintenance additionally requires product admission. */
export function eventAccessState(raw:unknown,publicKnowledge:boolean){
 if(publicKnowledge)return{through:!!raw&&typeof raw==='object'&&(raw as {status?:string}).status==='ready',canRead:!!raw&&typeof raw==='object'&&(raw as {status?:string}).status==='ready'};
 const state=raw as AccessState;
 if(!state||typeof state!=='object'||!isThrough(state))return{through:false,canRead:false};
 return{through:true,canRead:state.status==='open'||state.status==='authenticated'&&permits(state.user.productAccess,'data.read')};
}
