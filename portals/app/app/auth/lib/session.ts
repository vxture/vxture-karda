import type {JWTPayload} from 'jose';
import type {OidcConfig} from './config';
import {toAuthUser,type AccessClaims,type AuthUser} from './claims';
import {frameworkIdentityContext} from '../../composition/framework-identity';

export type SessionContextRead=(plane:'customer'|'workforce',id:string)=>Promise<{claims:JWTPayload}|null>;
/** FW alone resolves, refreshes and revokes RP sessions. This adapter projects product claims. */
export async function getAuthUser(_cfg:OidcConfig,rpsid:string,read:SessionContextRead=frameworkIdentityContext):Promise<AuthUser|null>{
 const context=await read('customer',rpsid);
 return context?toAuthUser(context.claims as unknown as AccessClaims):null;
}
/** An unavailable identity service must remain distinct from an anonymous user. */
export async function resolveSessionUser(cfg:OidcConfig,rpsid:string|undefined,resolve:typeof getAuthUser=getAuthUser):Promise<{available:true;user:AuthUser|null}|{available:false;user:null}>{
 if(!rpsid)return{available:true,user:null};
 try{return{available:true,user:await resolve(cfg,rpsid)};}catch{return{available:false,user:null};}
}
