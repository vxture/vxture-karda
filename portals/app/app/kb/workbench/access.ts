import {fingerprint,permitted} from '../core/contract';
import { customerActor } from '../core/customer-actor';
import {publicCustomer} from '../supply/identity';
import {operatorContext,withOperatorAuthority} from '../../operations/lib/access';
import {workforceActor} from '../core/actors';
import type {KnowledgeRealm} from './context';
export async function knowledgeAccess(realm:KnowledgeRealm){
 if(realm==='customer'){const c=await publicCustomer().resolve();let manage=false;try{manage=permitted(await customerActor().resolve(),'create')}catch{}return {manage,realm,principal:c.principal,team:'租户团队',space:c.workspace??c.home,stamp:fingerprint({realm,principal:c.principal,space:c.workspace??c.home,authority:c.stamp})};}
 const op=await operatorContext();return withOperatorAuthority(op,async()=>{const s=await workforceActor(op.sub).resolve();return {manage:permitted(s,'create'),realm,principal:s.subject,team:'产品运营团队',space:s.space,stamp:fingerprint({realm,principal:s.subject,space:s.space,authority:s.stamp})};});
}
export async function availableKnowledgeContexts(){return Promise.all(['customer','workforce'].map(async realm=>{try{return await knowledgeAccess(realm as KnowledgeRealm)}catch{return null}})).then(rows=>rows.filter((x):x is NonNullable<typeof x>=>x!==null));}
