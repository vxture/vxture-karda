import ManagementFrame from '../management-frame';
import ConfigurationPanel from '../../kb/configuration/panel';
export const dynamic='force-dynamic';
export default function Page(){return <ManagementFrame active='/operations/settings'><ConfigurationPanel endpoint='/api/operations/configuration' mode='product'/></ManagementFrame>;}
