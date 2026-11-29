import {redirect} from 'next/navigation';
import {ProductGate} from '../../access/product-gate';
import {operationsReturn} from '../lib/config';
import {operatorContext} from '../lib/access';
import {runtimeAuthority} from '../lib/authority';
import {resolvePageAccess} from '../lib/page-access';
export const dynamic='force-dynamic';
export default async function Gate({searchParams}:{searchParams:Promise<{from?:string|string[]}>}){const p=await searchParams,from=operationsReturn(typeof p.from==='string'?p.from:null),access=await resolvePageAccess({actor:operatorContext,authority:runtimeAuthority});if(access.state==='allowed')redirect(from==='/operations/gate'||from.startsWith('/operations/gate?')?'/operations':from);return <ProductGate productName='Karda' destination={from} operationsState={access.state}/>;}
