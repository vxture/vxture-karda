import OperationsShell from './operations-shell';
import {redirect} from 'next/navigation';
import {operatorContext} from './lib/access';
import {runtimeAuthority} from './lib/authority';
import {resolvePageAccess} from './lib/page-access';
export default async function ManagementFrame({children,active}:{children:React.ReactNode;active:string}){const access=await resolvePageAccess({actor:operatorContext,authority:runtimeAuthority});if(access.state!=='allowed')redirect('/operations/gate?'+new URLSearchParams({from:active,reason:access.state}));return <OperationsShell active={active}>{children}</OperationsShell>;}
