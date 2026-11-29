import OperationsShell from './operations-shell';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {operatorContext} from './lib/access';
import {runtimeAuthority} from './lib/authority';
import {resolvePageAccess} from './lib/page-access';
import {logoutCsrf} from './lib/logout-csrf';
import {operationsConfig} from './lib/config';
export default async function ManagementFrame({children,active}:{children:React.ReactNode;active:string}){const access=await resolvePageAccess({actor:operatorContext,authority:runtimeAuthority});if(access.state!=='allowed')redirect('/operations/gate?'+new URLSearchParams({from:active,reason:access.state}));const cfg=operationsConfig(),csrf=logoutCsrf(cfg.clientSecret,access.actor.rpsid);return <OperationsShell active={active} csrf={csrf}>{children}</OperationsShell>;}
