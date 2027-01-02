"use client";
import {useCallback,useMemo} from 'react';
import {useSearchParams} from 'next/navigation';
import {CustomerGatePage,GatePage,createCustomerGateCheck} from '@vxturestudio/app-framework/gates/react';
import {type CustomerGateState} from '@vxturestudio/app-framework/gates';
import {signInFailure} from '@vxturestudio/app-framework/contracts';
import {PRODUCT_ROUTE_POLICY,productNavigation} from '../composition/route-policy';
import {LocaleProvider,useLocale} from '../_shell/locale';
import {isThrough,type AccessState} from './types';
import type {OperationsGateState} from './operations-view';
import {productGateBranding} from './product-branding';

export interface ProductGateProps {
 productName:string;destination:string;operationsState?:OperationsGateState;
 accessEndpoint?:'/api/access'|'/api/knowledge/access';
}
export function ProductGate(props:ProductGateProps){return <LocaleProvider><Gate {...props}/></LocaleProvider>;}
function gateState(raw:unknown,publicKnowledge:boolean):CustomerGateState|null{
 const state=raw as AccessState|{status:'ready'};
 if(publicKnowledge&&state?.status==='ready')return null;
 if(!state||typeof state.status!=='string')return 'unavailable';
 if(state.status==='ready')return 'unavailable';
 if(isThrough(state))return null;
 switch(state.status){
 case 'anonymous':return 'signin';case 'inactive-account':return 'inactive';case 'no-workspace':return 'workspace';
 case 'role-required':case 'product-unassigned':return 'permission-required';case 'unconfigured':return 'unconfigured';
 case 'authenticated':return state.gates.cta==='renew'||state.gates.cta==='pay'?state.user.canManage?'renew':'renew-member':state.user.canManage?'subscription':'subscription-member';
 default:return 'unavailable';
 }
}
function Gate({productName,destination,operationsState,accessEndpoint='/api/access'}:ProductGateProps){
 const {locale,setLocale}=useLocale(),params=useSearchParams();
 const navigation=useMemo(()=>productNavigation(operationsState?'workforce':'customer'),[operationsState]);
 const project=useCallback((body:unknown)=>gateState(body,accessEndpoint==='/api/knowledge/access'),[accessEndpoint]);
 const check=useMemo(()=>createCustomerGateCheck(project,accessEndpoint==='/api/access'?'/api/product/access':accessEndpoint),[project,accessEndpoint]);
 const chrome={...productGateBranding(operationsState?'workforce':'customer'),routePolicy:PRODUCT_ROUTE_POLICY,productName,locale,onLocaleChange:setLocale,
  brandHref:operationsState?'/operations':'/',logoSrc:'/entry/karda-mark.svg',
  copyright:'\u00a9 2026 VXTURE \u00b7 RUYIN',websiteHref:'https://vxture.com/',
  legalLinks:[{label:locale==='zh-CN'?'\u670d\u52a1\u6761\u6b3e':'Terms',href:'https://vxture.com/legal/terms'},{label:locale==='zh-CN'?'\u9690\u79c1\u653f\u7b56':'Privacy',href:'https://vxture.com/legal/privacy'}],
 };
 if(operationsState)return <GatePage {...chrome} selection={{plane:'workforce',state:operationsState==='login'?'signin':operationsState==='denied'?'permission-required':'unavailable'}}
  routes={{signin:navigation.signInHref(destination)}} onRecheck={()=>window.location.reload()}/>;
 return <CustomerGatePage {...chrome} navigation={navigation} destination={destination}
  failure={signInFailure(params.get('result'))} check={check}
  routes={{workspace:'https://console.vxture.com/',activate:'https://vxture.com/'+locale+'/pricing?product=karda',subscription:'https://vxture.com/'+locale+'/pricing?product=karda'}}/>;
}
