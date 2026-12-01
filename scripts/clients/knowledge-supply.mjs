#!/usr/bin/env node
/** Standard signed client. Bearer stays in process memory and is never logged. */
import {randomUUID} from 'node:crypto';
const base=process.env.KARDA_KNOWLEDGE_URL??'https://karda.ruyin.work';
const url=new URL('/api/tools/knowledge_supply',base);
if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw Error('HTTPS required');
let token=process.env.KARDA_KNOWLEDGE_BEARER;
if(!token){
 const e=process.env,workspace=e.KARDA_KNOWLEDGE_WORKSPACE_ID??e.PLATFORM_DEMO_WORKSPACE_ID;
 if(!e.OIDC_ISSUER||!e.OIDC_CLIENT_ID||!e.OIDC_CLIENT_SECRET||!workspace)throw Error('Use the existing caller OIDC configuration and a real authorized workspace; no manual ticket is required');
 const issuer=new URL('/oidc/token',e.OIDC_ISSUER);
 if(issuer.protocol!=='https:')throw Error('HTTPS issuer required');
 const exchange=await fetch(issuer,{method:'POST',redirect:'error',headers:{Authorization:'Basic '+Buffer.from(encodeURIComponent(e.OIDC_CLIENT_ID)+':'+encodeURIComponent(e.OIDC_CLIENT_SECRET)).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',audience:'karda',workspace_id:workspace}),signal:AbortSignal.timeout(12000)});
 const grant=await exchange.json();
 if(!exchange.ok||typeof grant.access_token!=='string')throw Error('Formal credential exchange failed (HTTP '+exchange.status+')');
 token=grant.access_token;
}
const action=process.argv[2]??'catalog';
const allowed=['catalog','search','fact','evidence','context','graph','trace','feedback'];
if(!allowed.includes(action))throw Error('Unsupported action');
const id=process.env.KARDA_KNOWLEDGE_KB;
const input=['catalog','trace'].includes(action)?{action}:action==='feedback'?{action,executionId:process.env.KARDA_KNOWLEDGE_EXECUTION,rating:process.env.KARDA_KNOWLEDGE_RATING??'missing',note:process.env.KARDA_KNOWLEDGE_NOTE??'Client acceptance feedback'}:{action:'invoke',invocation:{requestId:randomUUID(),action,refs:[{kind:'kb',id,visibility:'public',mode:'follow',version:null}],query:process.env.KARDA_KNOWLEDGE_QUERY??'',topK:10}};
if(!['catalog','trace','feedback'].includes(action)&&!id)throw Error('KARDA_KNOWLEDGE_KB is required');
const r=await fetch(url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});
const text=await r.text();let result;try{result=JSON.parse(text)}catch{throw Error('Non-JSON response (HTTP '+r.status+')')}
console.log(JSON.stringify({httpStatus:r.status,result},null,2));
if(!r.ok)process.exitCode=1;
