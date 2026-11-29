import {redirect} from 'next/navigation';
import {publicCustomer} from '../kb/supply/identity';
import SupplyFrame from '../kb/supply/frame';
export const dynamic='force-dynamic';
export default async function Page(){try{await publicCustomer().resolve();}catch{redirect('/auth/login?returnTo=%2Fknowledge-service-center');}return <SupplyFrame/>;}
