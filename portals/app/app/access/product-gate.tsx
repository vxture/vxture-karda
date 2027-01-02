"use client";
import {useMemo,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {CustomerGatePage,GatePage,createCustomerGateCheck} from '@vxturestudio/app-framework/gates/react';
import {signInFailure} from '@vxturestudio/app-framework/contracts';
import {PRODUCT_ROUTE_POLICY,productNavigation} from '../composition/route-policy';
import {LocaleProvider,useLocale} from '../_shell/locale';
import type {OperationsGateState} from './operations-view';
import {productGateBranding} from './product-branding';
import {customerGateEndpoint,projectCustomerGate,customerGateCopy,customerGateCheckingCopy,type CustomerGateProjection} from './customer-gate';

export interface ProductGateProps {
 productName:string;destination:string;operationsState?:OperationsGateState;
 accessEndpoint?:'/api/access'|'/api/knowledge/access';
}
export function ProductGate(props:ProductGateProps){return <LocaleProvider><Gate {...props}/></LocaleProvider>;}
function Gate({productName,destination,operationsState,accessEndpoint:requestedEndpoint}:ProductGateProps){
 const accessEndpoint=requestedEndpoint??customerGateEndpoint(destination);
 const [presentation,setPresentation]=useState<CustomerGateProjection>();
 const {locale,setLocale}=useLocale(),params=useSearchParams();
 const navigation=useMemo(()=>productNavigation(operationsState?'workforce':'customer'),[operationsState]);
 const check=useMemo(()=>{
  let projected:CustomerGateProjection|undefined;
  const inspect=createCustomerGateCheck(body=>{
   projected=projectCustomerGate(body,accessEndpoint==='/api/knowledge/access');
   return projected.state;
  },accessEndpoint==='/api/access'?'/api/product/access':accessEndpoint);
  return async()=>{
   projected=undefined;
   const result=await inspect();
   const detail=projected as CustomerGateProjection|undefined;
   setPresentation(detail?.state===result.state?detail:{state:result.state});
   return result;
  };
 },[accessEndpoint]);
 const failure=signInFailure(params.get('result'));
 const copy=customerGateCopy(presentation,locale)??(!presentation&&!failure?customerGateCheckingCopy(accessEndpoint==='/api/knowledge/access',locale):undefined);
 const chrome={...productGateBranding(operationsState?'workforce':'customer'),routePolicy:PRODUCT_ROUTE_POLICY,productName,locale,onLocaleChange:setLocale,
  brandHref:operationsState?'/operations':'/',logoSrc:'/entry/karda-mark.svg',
  copyright:'\u00a9 2026 VXTURE \u00b7 RUYIN',websiteHref:'https://vxture.com/',
  legalLinks:[{label:locale==='zh-CN'?'\u670d\u52a1\u6761\u6b3e':'Terms',href:'https://vxture.com/legal/terms'},{label:locale==='zh-CN'?'\u9690\u79c1\u653f\u7b56':'Privacy',href:'https://vxture.com/legal/privacy'}],
 };
 if(operationsState)return <GatePage {...chrome} selection={{plane:'workforce',state:operationsState==='login'?'signin':operationsState==='denied'?'permission-required':'unavailable'}}
  routes={{signin:navigation.signInHref(destination)}} onRecheck={()=>window.location.reload()}/>;
 return <CustomerGatePage {...chrome} copy={copy} navigation={navigation} destination={destination}
  failure={failure} check={check}
  routes={{workspace:'https://console.vxture.com/',activate:'https://vxture.com/'+locale+'/pricing?product=karda',subscription:'https://vxture.com/'+locale+'/pricing?product=karda'}}/>;
}
