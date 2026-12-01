import {NextResponse} from 'next/server';
import {knowledgeRealm} from '../../../../../../kb/workbench/context';
import {knowledgeAccess} from '../../../../../../kb/workbench/access';
import {coreHttp} from '../../../../../../kb/core/http';
import {supplyHttp} from '../../../../../../kb/supply/http';
export const dynamic='force-dynamic';
async function handle(req:Request,ctx:{params:Promise<{realm:string;stamp:string;kind:string}>}){const p=await ctx.params,realm=knowledgeRealm(p.realm);const headers={'Cache-Control':'no-store'};if(!realm||!['core','supply'].includes(p.kind)||!/^[a-f0-9]{64}$/.test(p.stamp))return NextResponse.json({error:'knowledge_invalid_context'},{status:400,headers});try{const current=await knowledgeAccess(realm);if(current.stamp!==p.stamp)return NextResponse.json({error:'knowledge_context_changed'},{status:409,headers});return p.kind==='core'?coreHttp(req,realm):supplyHttp(req,realm);}catch{return NextResponse.json({error:'knowledge_identity_unavailable'},{status:401,headers});}}
export const GET=handle;
export const POST=handle;
