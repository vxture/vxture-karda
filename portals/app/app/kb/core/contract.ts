/** Unified typed knowledge commands and immutable release manifest. */
import {createHash} from 'node:crypto';
export const KINDS=['source','document','fact','evidence','entity','relation'] as const;
export type Kind=typeof KINDS[number];
export type Action='production'|'read'|'create'|'edit'|'source'|'review'|'publish'|'archive';
export const PLATFORM_SPACE='6b617264-6100-4000-8000-000000000001';
export function stableId(seed:string){const h=createHash('sha256').update(seed).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);}
export function canonical(v:unknown):unknown{if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,canonical(x)]));return v;}
export function fingerprint(v:unknown){return createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');}
export function text(v:unknown,max=10000){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('core_invalid_input');return v.trim();}
export function uuid(v:unknown){const s=text(v,36);if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s))throw Error('core_invalid_id');return s.toLowerCase();}
export function integer(v:unknown){if(!Number.isSafeInteger(v)||Number(v)<0)throw Error('core_invalid_version');return Number(v);}
export interface InputContent {kind:Kind;title:string;body:string;uri:string|null;rights:string|null;validity:string|null;sourceRevisionId:string|null;startOffset:number|null;endOffset:number|null;subjectId:string|null;objectId:string|null;predicate:string|null}
export function content(v:Record<string,unknown>):InputContent{if(!KINDS.includes(v.kind as Kind))throw Error('core_invalid_kind');const kind=v.kind as Kind;const x:InputContent={kind,title:text(v.title,512),body:typeof v.body==='string'?v.body:'',uri:null,rights:null,validity:null,sourceRevisionId:null,startOffset:null,endOffset:null,subjectId:null,objectId:null,predicate:null};if(x.body.length>500000)throw Error('core_invalid_input');
 if(kind==='source'){let url:URL;try{url=new URL(text(v.uri,2048));}catch{throw Error('core_invalid_source');}if(url.protocol!=='https:'||url.username||url.password)throw Error('core_invalid_source');x.uri=url.href;x.rights=text(v.rights,4000);x.validity=text(v.validity,16);if(!['current','historical','unknown','withdrawn'].includes(x.validity))throw Error('core_invalid_source');if(!x.body.trim())throw Error('core_invalid_source');}
 if(['document','fact','evidence','relation'].includes(kind))x.sourceRevisionId=uuid(v.sourceRevisionId);
 if(['document','fact','evidence'].includes(kind)){x.startOffset=integer(v.startOffset);x.endOffset=integer(v.endOffset);if(x.endOffset<=x.startOffset||!x.body.trim())throw Error('core_invalid_locator');}
 if(kind==='relation'){x.subjectId=uuid(v.subjectId);x.objectId=uuid(v.objectId);x.predicate=text(v.predicate,128);}
 return x;}
export interface AuthoritySnapshot {productOwner?:boolean;configManage?:boolean;exportAllowed?:boolean;homeSpace?:string;homeAuthority?:string;collaboration?:{kb:string;mode:string;contentIds:string[];teamId?:string;stamp:string};realm:'workforce'|'customer';subject:string;space:string;kind:'platform'|'tenant';tenant:string|null;workspace:string|null;stamp:string;actions:Record<Action,string[]>}
export interface Actor {resolve():Promise<AuthoritySnapshot>}
export function permitted(s:AuthoritySnapshot,a:Action,kb?:string){return (s.actions[a]??[]).includes('*')||!!kb&&(s.actions[a]??[]).includes(kb);}
export function actorKey(s:AuthoritySnapshot){return s.realm+':'+s.subject;}
export function assertSame(a:AuthoritySnapshot,b:AuthoritySnapshot){if(fingerprint(a)!==fingerprint(b))throw Error('core_authority_changed');}
