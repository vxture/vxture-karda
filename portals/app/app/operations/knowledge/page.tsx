import ManagementFrame from '../management-frame';
import KnowledgeWorkspace from '../../kb/core/workspace';
export const dynamic='force-dynamic';
export default function Page(){return <ManagementFrame active='/operations/knowledge'><KnowledgeWorkspace endpoint='/api/operations/knowledge-core' platform/></ManagementFrame>;}
