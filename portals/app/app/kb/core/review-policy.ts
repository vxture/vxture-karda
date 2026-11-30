import {PLATFORM_SPACE,actorKey,type AuthoritySnapshot} from './contract';
import {independent} from './provenance';
/** Only the current product owner in its own platform space can confirm personally. */
export function reviewDecision(s:AuthoritySnapshot,authors:string[],ownerConfirm:unknown){
 if(ownerConfirm===true){
  if(s.productOwner!==true||s.realm!=='workforce'||s.kind!=='platform'||s.space!==PLATFORM_SPACE||s.collaboration)throw Error('core_forbidden');
  return {reviewMode:'owner_confirmation',reviewer:actorKey(s)};
 }
 independent(actorKey(s),authors);
 return {reviewMode:'independent',reviewer:actorKey(s)};
}
