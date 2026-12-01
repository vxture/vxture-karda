#!/usr/bin/env node
/** Standard signed client. Bearer stays in process memory and is never logged. */
import {randomUUID} from 'node:crypto';
const base=process.env.KARDA_KNOWLEDGE_URL??'https://karda.ruyin.work';
const url=new URL('/api/tools/knowledge_supply',base);
if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw Error('HTTPS required');
const token=process.env.KARDA_KNOWLEDGE_BEARER;
if(!token)throw Error('KARDA_KNOWLEDGE_BEARER is required; obtain a formal platform ticket');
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
