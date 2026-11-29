import KnowledgeWorkspace from '../../kb/core/workspace';
export const dynamic='force-dynamic';
export default function Page(){return <KnowledgeWorkspace endpoint='/api/knowledge/core'/>;}
