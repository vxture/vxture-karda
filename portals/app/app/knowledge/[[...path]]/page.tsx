import Link from 'next/link';
import {ProductGate} from '../../access/product-gate';
import {redirect,notFound} from 'next/navigation';
import KnowledgeWorkspace from '../../kb/core/workspace';
import SupplyPanel from '../../kb/supply/panel';
import KnowledgeShell from '../../kb/workbench/shell';
import {availableKnowledgeContexts} from '../../kb/workbench/access';
import {knowledgeRealm,knowledgeHref,workbenchEndpoint} from '../../kb/workbench/context';
import ConfigurationPanel from '../../kb/configuration/panel';
import KnowledgeDashboard from '../../kb/workbench/dashboard';
import {ToolsClient} from '../../(portal)/tools/tools-client';
import {EvaluationClient} from '../../(portal)/evaluation/evaluation-client';
import {QueueClient} from '../../(portal)/evaluation/queue/queue-client';
import {EvalSetsClient} from '../../(portal)/evaluation/sets/sets-client';
import AccessGuide from '../../kb/workbench/access-guide';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{path?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const p=await params,q=await searchParams,path=p.path??[],raw=typeof q.as==='string'?q.as:undefined,realm=knowledgeRealm(raw),contexts=await availableKnowledgeContexts();
 if(raw&&!realm)return <main className='p-6'><h1>工作身份无效</h1><Link href='/knowledge'>重新选择工作身份</Link></main>;
 if(!realm){if(contexts.length===1){const extra=Object.fromEntries(Object.entries(q).filter((e):e is [string,string]=>typeof e[1]==='string'&&e[0]!=='as'));redirect(knowledgeHref(contexts[0].realm,path.join('/'),extra));}return <main className='w-full min-w-0 mx-auto max-w-xl space-y-4 p-6'><h1 className='text-xl'>选择知识工作身份</h1><p>运营与租户使用同一工作台，权限分别核验。</p>{contexts.map(c=><a key={c.realm} className='block rounded border p-4' href={knowledgeHref(c.realm,path.join('/'),typeof q.id==='string'?{id:q.id}:{})}>{c.team}</a>)}{!contexts.length&&<><Link className='block' href={'/auth/login?returnTo='+encodeURIComponent('/knowledge?as=customer')}>租户账号登录</Link><Link className='block' href='/operations/gate?from=%2Foperations%2Fknowledge'>员工账号登录</Link></>}</main>;}
 const context=contexts.find(c=>c.realm===realm);if(!context){const extra=Object.fromEntries(Object.entries(q).filter((e):e is [string,string]=>typeof e[1]==='string'&&e[0]!=='as'));const destination=knowledgeHref(realm,path.join('/'),extra);if(realm==='workforce')redirect('/operations/gate?from='+encodeURIComponent(destination));return <ProductGate productName='Karda' destination={destination} accessEndpoint='/api/knowledge/access'/>;}
 const services=path[0]==='services',library=path[0]==='libraries'?path[1]:undefined;
 if(path.length&& !['libraries','production','services','settings','evaluation','tools'].includes(path[0]))notFound();
 if(library&&!/^[0-9a-f-]{36}$/i.test(library))notFound();
 return <KnowledgeShell context={context} contexts={contexts}><div key={realm+':'+context.principal+':'+context.space+':'+context.stamp}>{path[0]==='tools'?<ToolsClient realm={realm}/>:path[0]==='evaluation'?(path[1]==='sets'?<EvalSetsClient realm={realm}/>:path[1]==='queue'?<QueueClient realm={realm}/>:<EvaluationClient realm={realm}/>):!path.length?<KnowledgeDashboard realm={realm} core={workbenchEndpoint(realm,'core',context.stamp)} supply={workbenchEndpoint(realm,'supply',context.stamp)}/>:path[0]==='settings'?<ConfigurationPanel endpoint={realm==='workforce'?'/api/operations/configuration':'/api/configuration'}/>:services?(path[1]==='access'?<AccessGuide/>:<SupplyPanel endpoint={workbenchEndpoint(realm,'supply',context.stamp)} configurationEndpoint={realm==='workforce'?'/api/operations/configuration':'/api/configuration'} manage={context.manage}/>):<KnowledgeWorkspace endpoint={workbenchEndpoint(realm,'core',context.stamp)} platform={realm==='workforce'} initialId={library??(typeof q.id==='string'?q.id:undefined)} section={typeof q.section==='string'?q.section:path.slice(2).join('/')} realm={realm}/>}</div></KnowledgeShell>;
}
