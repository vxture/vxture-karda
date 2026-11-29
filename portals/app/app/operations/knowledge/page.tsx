import ManagementFrame from '../management-frame';
import OperationsClient from '../operations-client';
export const dynamic='force-dynamic';
export default function Page(){return <ManagementFrame active='/operations/knowledge'><OperationsClient/></ManagementFrame>;}
