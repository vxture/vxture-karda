import ManagementFrame from './management-frame';
import ManagementCenter from './management-center';
export const dynamic='force-dynamic';
export default function Page(){return <ManagementFrame active='/operations'><ManagementCenter section='overview'/></ManagementFrame>;}
