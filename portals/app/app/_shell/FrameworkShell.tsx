"use client";

import Link from 'next/link';
import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {usePathname,useRouter,useSearchParams} from 'next/navigation';
import {Button,type ShellNavSection} from '@vxture/design-system';
import {createCustomerSessionClient,createWorkforceSessionClient} from '@vxturestudio/app-framework/client';
import {type SessionSnapshot} from '@vxturestudio/app-framework/contracts';
import {GatePage} from '@vxturestudio/app-framework/gates/react';
import {STANDARD_HEADER_MODE,type ShellDestination} from '@vxturestudio/app-framework/shell';
import {ProductShellConfigurationProvider,ProductShellPage,productTenantQuotas,useProductTenantPanel,type ProductShellConfiguration,type ProductTenantEntitlement} from '@vxturestudio/app-framework/shell/react';
import {AuxiliaryHost} from '@vxturestudio/app-framework/auxiliary/react';
import {PRODUCT_ROUTE_POLICY,productNavigation} from '../composition/route-policy';
import {useLocale} from './locale';
import {productGateBranding} from '../access/product-branding';
import {sessionGateCopy} from './session-gate';
import {useMessages} from '../_i18n/useMessages';
import {shell as shellMessages} from '../_i18n/messages/shell';
import {NAV_SECTIONS,navHrefActive,portalDestination,portalNavActive,type NavSectionDef} from './nav';
import {AgentHub} from './AgentHub';
import type {ShellData} from '../kb/demo/shell-types';
import type {KnowledgeRealm,KnowledgeShellIdentity} from '../kb/workbench/context';

const mode={...STANDARD_HEADER_MODE,visible:{...STANDARD_HEADER_MODE.visible,G5:false}};
const operationsEntries=[
 ['/operations','operationsOverview'],['/operations/members','operationsMembers'],
 ['/operations/settings','operationsConfiguration'],['/knowledge/settings?as=workforce','operationsTeamSettings'],
 ['/operations/execution','operationsExecution'],['/operations/audit','operationsAudit'],
 ['/operations/diagnostics','operationsDiagnostics'],
] as const;
function pending(plane:KnowledgeRealm):SessionSnapshot{return{schemaVersion:1,plane,status:'loading',scopeKey:null,person:null,...(plane==='customer'?{workspace:null}:{})} as SessionSnapshot;}
function useShellSession(plane:KnowledgeRealm,contextKey:string){
 const [state,setState]=useState<{key:string;snapshot:SessionSnapshot}>();
 const key=plane+':'+contextKey;
 useEffect(()=>{
  let live=true;const client=plane==='customer'?createCustomerSessionClient():createWorkforceSessionClient();
  const update=(snapshot:SessionSnapshot)=>{if(live)setState({key,snapshot});};
  const stop=client.subscribe(()=>{const value=client.current();if(value)update(value);});
  void client.read().then(update).catch(()=>update({...pending(plane),status:'unavailable'}));
  return()=>{live=false;stop();client.dispose();};
 },[plane,key]);
 return state?.key===key?state.snapshot:pending(plane);
}
const readEntitlement=async(signal:AbortSignal):Promise<ProductTenantEntitlement>=>{
 const response=await fetch('/api/entitlement',{cache:'no-store',signal});
 if(!response.ok)throw Error('resources_unavailable');
 const body=await response.json(),entitlement=body.entitlement;
 if(!entitlement||!Array.isArray(entitlement.quota_pools))throw Error('resources_unavailable');
 return{tier:entitlement.tier??null,quotas:productTenantQuotas(entitlement.quota_pools)};
};

/** Both product surfaces use FW's standard shell; knowledge content stays one implementation. */
export function FrameworkShell({children,knowledge,shell=null,contextKey='product',sessionKey,operations=false}:{
 children:ReactNode;knowledge?:KnowledgeShellIdentity;shell?:ShellData|null;contextKey?:string;sessionKey?:string;operations?:boolean;
}){
 const plane:KnowledgeRealm=operations?'workforce':knowledge?.context.realm??'customer';
 const pathname=usePathname()??'/',query=useSearchParams(),current=pathname+'?'+query;
 const router=useRouter(),{locale,setLocale}=useLocale(),messages=useMessages(shellMessages);
 const snapshot=useShellSession(plane,sessionKey??contextKey),navigation=useMemo(()=>productNavigation(plane),[plane]);
 const [collapsed,setCollapsed]=useState(false),[hubOpen,setHubOpen]=useState(false);
 useEffect(()=>{try{setCollapsed(localStorage.getItem('karda-shell-nav')==='1');setHubOpen(localStorage.getItem('karda-shell-dock')==='1');}catch{}},[]);
 const toggleNav=()=>setCollapsed(value=>{try{localStorage.setItem('karda-shell-nav',value?'0':'1');}catch{}return !value;});
 const changeHub=(value:boolean)=>{setHubOpen(value);try{localStorage.setItem('karda-shell-dock',value?'1':'0');}catch{}};
 const destination=(key:string,legacy:string)=>knowledge?portalDestination(key,plane,query.get('id')?{id:query.get('id')!}:{}):legacy;
 const sections:ShellNavSection[]=operations?[
  {title:messages.platformKnowledge,items:[{label:messages.knowledgeWorkspace,href:'/knowledge?as=workforce',icon:'squares-four'}]},
  {title:locale==='zh-CN'?'\u8fd0\u8425\u7ba1\u7406':'Operations',items:operationsEntries.map(([href,labelKey])=>({href,label:messages[labelKey],icon:'squares-four' as const}))},
 ]:NAV_SECTIONS.map(section=>({title:messages[section.titleKey],dividerBefore:section.dividerBefore??false,items:section.items.map(item=>({href:destination(item.key,item.href),label:messages[item.labelKey],subLabel:item.subLabel,icon:item.icon}))}));
 if(!operations&&plane==='workforce')sections.push({title:messages.operationsManagement,items:[{href:'/operations',label:messages.operationsManagement,icon:'squares-four'}]});
 const catalog:ShellDestination[]=sections.flatMap((section,si)=>section.items.map((item,ii)=>({id:si+'-'+ii,label:item.label,href:item.href,plane})));
 const home=operations?'/operations':destination('home','/');
 const selected=[...catalog].sort((a,b)=>b.href.split('?')[0].length-a.href.split('?')[0].length).find(item=>knowledge?portalNavActive(item.href,current):navHrefActive(item.href,pathname));
 const tenantPanel=useProductTenantPanel({scopeKey:plane==='customer'?snapshot.scopeKey:null,appCenterHref:'https://console.vxture.com/',tenantInfoHref:'https://console.vxture.com/',readEntitlement});
 const switcher=tenantPanel.switcher;
 const activeTenant=switcher.state==='ready'?switcher.groups.find(group=>group.options.some(option=>option.key===switcher.activeKey)):undefined;
 const activeWorkspace=activeTenant?.options.find(option=>switcher.state==='ready'&&option.key===switcher.activeKey);
 const displaySnapshot:SessionSnapshot=snapshot.plane==='customer'&&activeTenant?{...snapshot,workspace:{organizationName:activeTenant.title,organizationShortName:activeTenant.shortName??null,workspaceName:activeWorkspace?.label??null}}:snapshot;
 const configuration:ProductShellConfiguration={
  routePolicy:PRODUCT_ROUTE_POLICY,productCode:'karda',plane,snapshot:displaySnapshot,
  brand:{label:'Karda',logoSrc:'/entry/karda-mark.svg',home,...(plane==='workforce'?{tag:'Opera'}:{})},
  catalog,onNavigate:href=>router.push(href),buttons:{},settingsHref:operations?'/operations/settings':destination('settings','/configuration'),
  scope:plane==='customer'?{plane,tenantPanel,...(activeTenant?.kind?{kind:activeTenant.kind}:{})}:{plane},
  account:{centerHref:'https://accounts.vxture.com/',logout:'standard',onSwitchUser:()=>window.location.assign(navigation.signInHref(current,true))},
  assistant:{open:hubOpen,onOpenChange:changeHub,staticSrc:'/entry/karda-mark.svg'},locales:[locale,locale==='zh-CN'?'en-US':'zh-CN'],
 };
 if(snapshot.status!=='authenticated')return <GatePage {...productGateBranding(plane)} copy={sessionGateCopy(plane,snapshot.status,locale)} routePolicy={PRODUCT_ROUTE_POLICY} productName='Karda' locale={locale}
  selection={{plane,state:snapshot.status==='loading'?'checking':snapshot.status==='anonymous'?'signin':'unavailable'}}
  brandHref={home} routes={{signin:navigation.signInHref(current)}} onRecheck={()=>window.location.reload()}
  copyright={'\u00a9 2026 VXTURE'} legalLinks={[]} onLocaleChange={setLocale}/>;
 return <ProductShellConfigurationProvider configuration={configuration}>
  <ProductShellPage onAction={()=>{}} mode={mode} activePath={selected?.href??current} sidebar={{sections,collapsed,onToggle:toggleNav,linkComponent:Link,domainName:'Karda'}}
   page={{id:operations?'operations':'knowledge',kind:'workspace',shell:'workspace'}}>
   <AuxiliaryHost open={hubOpen} presentation='dock' title={messages.agentName} description={messages.hubPending}
    closeLabel={messages.hubCollapse} onOpenChange={changeHub} showHeading={false} content={<AgentHub shell={shell} onClose={()=>changeHub(false)} destination={href=>{const item=(NAV_SECTIONS as readonly NavSectionDef[]).flatMap(section=>section.items).find(item=>item.href===href);return item?destination(item.key,item.href):href;}}/>}>
    {knowledge&&knowledge.contexts.length>1&&<nav aria-label={messages.productSurfaces} className='flex gap-sm'>{knowledge.contexts.map(context=><Button key={context.realm} nativeButton={false} variant='ghost' render={<Link href={portalDestination('home',context.realm)}/>}>{context.team}</Button>)}</nav>}
    {operations&&<Link href='/knowledge?as=customer'>{messages.customerWorkspace}</Link>}
    <div key={contextKey} className='contents'>{children}</div>
   </AuxiliaryHost>
  </ProductShellPage>
 </ProductShellConfigurationProvider>;
}
