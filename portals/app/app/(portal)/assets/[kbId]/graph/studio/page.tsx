import {redirect} from 'next/navigation';
import {legacyKnowledgeTarget} from '../../../../../kb/workbench/legacy';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<Record<string,string>>;searchParams:Promise<Record<string,string|string[]|undefined>>}){redirect(legacyKnowledgeTarget("(portal)/assets/[kbId]/graph/studio/page.tsx",'customer',await searchParams,await params));}
