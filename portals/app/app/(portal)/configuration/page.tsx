import {redirect} from 'next/navigation';
import {publicCustomer} from '../../kb/supply/identity';
import ConfigurationPanel from '../../kb/configuration/panel';
export const dynamic='force-dynamic';
export default async function Page(){try{await publicCustomer().resolve();}catch{redirect('/auth/login?returnTo=%2Fconfiguration');}return <ConfigurationPanel/>;}
