import ManagementFrame from '../management-frame';
import ExecutionPanel from './panel';
export const dynamic='force-dynamic';
export default function Page(){return <ManagementFrame active='/operations/execution'><ExecutionPanel/></ManagementFrame>;}
