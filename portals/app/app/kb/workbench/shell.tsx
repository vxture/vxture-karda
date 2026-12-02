'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import OperaTag from './opera-tag';
import type {ReactNode} from 'react';
import {ShellViewport,ShellHeader,ShellBrand,ShellPageContainer} from '@vxture/design-system';
import {knowledgeHref,type KnowledgeRealm} from './context';
type Context={realm:KnowledgeRealm;principal:string;team:string;space:string};
export default function KnowledgeShell({context,contexts,children}:{context:Context;contexts:Context[];children:ReactNode}){
 const q=useSearchParams(),id=q.get('id');const href=(path:string)=>knowledgeHref(context.realm,path,id&&path!=='settings'?{id,...Object.fromEntries(['production','semantic','task'].flatMap(k=>q.get(k)?[[k,q.get(k)!]]:[]))}:{});
 return <ShellViewport header={<ShellHeader leading={<div className='flex min-w-0 flex-wrap items-center gap-3'><ShellBrand href={knowledgeHref(context.realm)} label='Karda' logoSrc='/brand/vxture-logo.png'/>{context.realm==='workforce'&&<OperaTag/>}<span className='rounded border px-2 py-1 text-sm'>知识工作台</span></div>} trailing={<div className='flex min-w-0 flex-wrap items-center gap-3'><span className='max-w-52 truncate' title={context.space}>{context.team}</span><Link href={context.realm==='workforce'?'/operations':'/members'}>身份管理</Link></div>}/>} sidebarMode='expanded' sidebar={<nav className='space-y-4 p-4' aria-label='统一知识导航'><Link className='block' href={knowledgeHref(context.realm)}>工作台概览</Link><Link className='block' href={href('libraries')}>知识库与建设</Link><Link className='block' href={href('production')}>知识生产与治理</Link><Link className='block' href={knowledgeHref(context.realm,'services')}>知识服务与反馈</Link><Link className='block' href={knowledgeHref(context.realm,'services/access')}>机器接入说明</Link><Link className='block' href={knowledgeHref(context.realm,'settings')}>组织设置</Link><fieldset className='min-w-0 space-y-2 border-t pt-3'><legend>当前工作身份</legend>{contexts.map(c=><a key={c.realm} className='block rounded border p-2' aria-current={c.realm===context.realm?'true':undefined} href={knowledgeHref(c.realm)}>{c.team}{c.realm===context.realm?' · 当前':''}</a>)}<p className='break-all text-xs'>空间 {context.space}</p><p className='text-xs'>切换身份将重新进入工作台，未提交内容不保留。</p></fieldset></nav>}><ShellPageContainer className='min-w-0'>{children}</ShellPageContainer></ShellViewport>;
}
