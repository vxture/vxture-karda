"use client";
import {useEffect,useState,type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {useAccessEvents} from '../events/use-access-events';
import {useMessages} from '../_i18n/useMessages';
import {shell as shellMessages} from '../_i18n/messages/shell';
import {FrameworkShell} from './FrameworkShell';
import type {KnowledgeShellIdentity} from '../kb/workbench/context';
import type {ShellData} from '../kb/demo/shell-types';

export function PortalShell({children,knowledge}:{children:ReactNode;knowledge?:KnowledgeShellIdentity}){
 const pathname=usePathname(),access=useAccessEvents(!!knowledge),messages=useMessages(shellMessages);
 const [shell,setShell]=useState<ShellData|null>(null);
 useEffect(()=>{const controller=new AbortController();setShell(null);
  void fetch('/api/shell',{cache:'no-store',signal:controller.signal}).then(async response=>{if(response.ok){const data=await response.json();if(!controller.signal.aborted)setShell(data);}}).catch(()=>{});
  return()=>controller.abort();
 },[pathname,access.context]);
 if(access.blocked)return null;
 return <PortalFrame knowledge={knowledge} shell={shell} contextKey={access.context}>
  {access.recovering&&<p role='status'>{locale==='zh-CN'?'\u8fde\u63a5\u6682\u65f6\u4e2d\u65ad\uff0c\u6b63\u5728\u6062\u590d\u2026':'Connection interrupted. Reconnecting\u2026'}</p>}
  {access.canRead?children:<p role='status'>{messages.workspaceReadDenied}</p>}
 </PortalFrame>;
}
export function PortalFrame({children,shell=null,knowledge,contextKey='knowledge'}:{children:ReactNode;shell?:ShellData|null;knowledge?:KnowledgeShellIdentity;contextKey?:string}){
 return <FrameworkShell shell={shell} knowledge={knowledge} contextKey={contextKey}>{children}</FrameworkShell>;
}
