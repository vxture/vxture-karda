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
 const sessionKey=knowledge?JSON.stringify([knowledge.context.realm,knowledge.context.principal,knowledge.context.space]):'customer';
 return <PortalFrame knowledge={knowledge} shell={shell} contextKey={access.context} sessionKey={sessionKey}>
  {access.recovering&&<p role='status'>{messages.connectionRecovering}</p>}
  {access.canRead?children:<p role='status'>{messages.workspaceReadDenied}</p>}
 </PortalFrame>;
}
export function PortalFrame({children,shell=null,knowledge,contextKey='knowledge',sessionKey}:{children:ReactNode;shell?:ShellData|null;knowledge?:KnowledgeShellIdentity;contextKey?:string;sessionKey?:string}){
 return <FrameworkShell shell={shell} knowledge={knowledge} contextKey={contextKey} sessionKey={sessionKey}>{children}</FrameworkShell>;
}
