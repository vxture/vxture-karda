import type {AuthUser} from '../../auth/lib/claims';
/** Match publicCustomer's identity prerequisites, without requiring private maintenance entitlement. */
export function customerEntryState(result:{available:boolean;user:AuthUser|null}){
 if(!result.available)return {status:503,body:{error:'identity_unavailable'}};
 const user=result.user;if(!user)return {status:200,body:{status:'anonymous'}};
 if(user.accountStatus&&user.accountStatus!=='active')return {status:200,body:{status:'inactive-account'}};
 if(!user.activeOrg||!user.activeWorkspace)return {status:200,body:{status:'no-workspace',user}};
 return {status:200,body:{status:'ready'}};
}
