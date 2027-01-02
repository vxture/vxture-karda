import {toAuthUser,type AccessClaims} from '../../auth/lib/claims';
import {transaction,withOperatorAuthority} from '../../operations/lib/access';
import {getAuthUser as employeeUser} from '../../operations/lib/session';
import {operationsConfig} from '../../operations/lib/config';
import {getAuthUser} from '../../auth/lib/session';
import {getOidcConfig} from '../../auth/lib/config';
import {userAdmission} from '../../platform/admission';
import {productAssigned} from '../../platform/access';
import {resolveProductAccess} from '../../authz/store';
import {getEntitlementResolver} from '../../entitlement/resolver';
import {PLATFORM_SPACE,fingerprint,stableId,type Actor,type Action,type AuthoritySnapshot} from './contract';
export const emptyActions=():Record<Action,string[]>=>({production:[],read:[],create:[],edit:[],source:[],review:[],publish:[],archive:[]});
export function workforceActor(sub:string):Actor{return{resolve:()=>transaction(sub,'operations.enter',async(_db,access)=>{const rights=emptyActions(),map:Record<string,Action[]>={'production.manage':['production'],'content.read':['read'],'library.manage':['create','archive'],'content.edit':['edit'],'source.manage':['source'],'content.review':['review'],'content.publish':['publish']};for(const g of access.grants)for(const p of g.permissions)for(const a of map[p]??[])rights[a].push(...(g.scope.type==='product'?['*']:g.scope.ids));if(access.association.role==='owner')for(const a of Object.keys(rights) as Action[])rights[a]=['*'];return{productOwner:access.association.role==='owner',configManage:access.association.role==='owner',realm:'workforce',subject:sub,space:PLATFORM_SPACE,kind:'platform',tenant:null,workspace:null,stamp:fingerprint(access),exportAllowed:access.association.role==='owner'||access.grants.some(g=>g.permissions.includes('content.export')),actions:rights};})};}
export function customerSnapshot(user:import('../../auth/lib/claims').AuthUser):AuthoritySnapshot{if(!user.activeOrg||!user.activeWorkspace)throw Error('core_scope_required');const rights=emptyActions(),p=user.productAccess?.permissions??[];if(p.includes('data.read'))rights.read=['*'];if(p.includes('data.write'))for(const a of ['production','create','edit','source','archive'] as Action[])rights[a]=['*'];if(p.includes('product.manage'))rights.review=['*'];if(p.includes('service.publish'))rights.publish=['*'];return{realm:'customer',subject:user.sub,space:stableId('karda:tenant:'+user.activeOrg),kind:'tenant',tenant:user.activeOrg,workspace:user.activeWorkspace,stamp:fingerprint(user.productAccess),exportAllowed:p.includes('data.export'),configManage:p.includes('product.manage'),actions:rights};}
export async function backgroundActor(realm:'workforce'|'customer',sub:string,rpsid:string):Promise<Actor>{
 const {frameworkBackgroundContext}=await import('../../composition/framework-identity');
 return {resolve:async()=>{const ctx=await frameworkBackgroundContext(realm,rpsid);if(!ctx||ctx.session.subject!==sub)throw Error('core_session_revoked');
  if(realm==='workforce')return withOperatorAuthority({sub,rpsid},()=>workforceActor(sub).resolve());
  const user=toAuthUser(ctx.claims as unknown as AccessClaims);if(!user.activeOrg||!user.activeWorkspace)throw Error('core_session_changed');
  const context={orgId:user.activeOrg,workspaceId:user.activeWorkspace,subject:sub,subjectToken:ctx.session.accessToken,assertCurrent:async()=>{
   const live=await frameworkBackgroundContext(realm,rpsid);if(!live||live.session.accessToken!==ctx.session.accessToken||live.claims.sub!==sub||live.claims.active_org!==user.activeOrg||live.claims.active_workspace!==user.activeWorkspace)throw Error('core_session_changed');
  }};
  const admission=await userAdmission(user,{context:async()=>context,access:resolveProductAccess,assigned:productAssigned,entitlement:c=>getEntitlementResolver().resolve(c.workspaceId,c)});
  if(!admission.allowed)throw Error('core_forbidden');user.productAccess=admission.productAccess;return customerSnapshot(user);}};
}
