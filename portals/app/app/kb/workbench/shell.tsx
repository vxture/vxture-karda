'use client';
import type {ReactNode} from 'react';
import {LocaleProvider} from '../../_shell/locale';
import {PortalFrame,PortalShell} from '../../_shell/PortalShell';
import type {KnowledgeShellContext} from './context';
/** Reuse the tenant portal, including its original full navigation and header. */
export default function KnowledgeShell({context,contexts,children}:{context:KnowledgeShellContext;contexts:KnowledgeShellContext[];children:ReactNode}){const identity={context,contexts};return <LocaleProvider>{context.realm==='customer'?<PortalShell knowledge={identity}>{children}</PortalShell>:<PortalFrame knowledge={identity} contextKey={context.realm+':'+context.principal+':'+context.space}>{children}</PortalFrame>}</LocaleProvider>;}
