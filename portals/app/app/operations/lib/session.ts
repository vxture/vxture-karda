import type {JWTPayload} from 'jose';
import type {OidcConfig} from '../../auth/lib/config';
import type {SessionContextRead} from '../../auth/lib/session';
import {frameworkIdentityContext,frameworkBackgroundContext} from '../../composition/framework-identity';
import {workforce} from './identity';

/** Workforce sessions never borrow customer identity or storage. FW owns their lifecycle. */
export async function getAuthUser(_cfg:OidcConfig,rpsid:string,read:SessionContextRead=frameworkIdentityContext):Promise<string|null>{
 const context=await read('workforce',rpsid);return context?workforce(context.claims):null;
}
export async function resolveSessionUser(cfg:OidcConfig,rpsid:string|undefined,resolve:typeof getAuthUser=getAuthUser):Promise<{available:true;user:string|null}|{available:false;user:null}>{
 if(!rpsid)return{available:true,user:null};
 try{return{available:true,user:await resolve(cfg,rpsid)};}catch{return{available:false,user:null};}
}
export type BackgroundContextRead=(plane:'customer'|'workforce',id:string)=>Promise<{claims:JWTPayload;session:{subject:string;accessToken:string}}|null>;
/** Server-only delegated token from FW's non-refreshing live background context. */
export async function operationsSubjectToken(_cfg:OidcConfig,actor:{sub:string;rpsid:string},read:BackgroundContextRead=frameworkBackgroundContext):Promise<string>{
 const context=await read('workforce',actor.rpsid);
 if(!context||context.session.subject!==actor.sub||workforce(context.claims)!==actor.sub)throw Error('operations_unauthenticated');
 return context.session.accessToken;
}
