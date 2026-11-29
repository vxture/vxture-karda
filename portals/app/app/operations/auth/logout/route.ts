/**
 * Destroy only the operations RP session before accounts logout.
 * @package @karda/app
 * @layer Application
 * @category ProductOperations
 * @author AI-Generated
 * @date 2026-11-28
 */
import {cookies} from 'next/headers';
import {operationsConfig} from '../../lib/config';
import {completeLogout} from '../../../auth/lib/logout-response';
import {deleteSession} from '../../../auth/lib/session-store';
import {logoutCsrf,validLogoutRequest} from '../../lib/logout-csrf';
import {randomToken} from '../../../auth/lib/pkce';
export const dynamic='force-dynamic';
export async function POST(req:Request){const cfg=operationsConfig();const sid=(await cookies()).get(cfg.cookieName)?.value;if(!sid)return new Response(null,{status:303,headers:{Location:'/operations/gate','Cache-Control':'no-store'}});if(Number(req.headers.get('content-length')??0)>2048||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return new Response('forbidden',{status:403});let bytes=0,body='';const reader=req.body?.getReader();if(!reader)return new Response('forbidden',{status:403});const decoder=new TextDecoder();while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.length;if(bytes>2048){await reader.cancel();return new Response('forbidden',{status:403});}body+=decoder.decode(part.value,{stream:true});}body+=decoder.decode();const form=new URLSearchParams(body);if(form.getAll('csrf').length!==1||!validLogoutRequest(req.headers,cfg.appOrigin,form.get('csrf'),logoutCsrf(cfg.clientSecret,sid)))return new Response('forbidden',{status:403,headers:{'Cache-Control':'no-store'}});return completeLogout(cfg,sid,{deleteSession,state:()=>randomToken(16)});}
