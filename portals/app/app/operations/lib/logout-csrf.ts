import {createHmac,timingSafeEqual} from 'node:crypto';
/** Bound to this client and opaque RP session; cannot be reused across users or products. */
export function logoutCsrf(secret:string,session:string){if(!secret||!session)return '';return createHmac('sha256',secret).update('karda.operations.logout\0'+session).digest('hex');}
export function validLogoutRequest(headers:Headers,appOrigin:string,token:unknown,expected:string){
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!/^[a-f0-9]{64}$/.test(expected)||!timingSafeEqual(Buffer.from(token),Buffer.from(expected)))return false;
 let origin:string;try{origin=new URL(appOrigin).origin;}catch{return false;}
 const source=headers.get('origin'),site=headers.get('sec-fetch-site');
 // Navigation POST may carry an opaque/null Origin under browser referrer policy.
 // Only accept that case with both same-origin fetch metadata AND session-bound token.
 if(site&&site!=='same-origin')return false;
 return source===origin||(!source||source==='null')&&site==='same-origin';
}
