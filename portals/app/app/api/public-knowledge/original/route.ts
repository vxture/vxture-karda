import {NextResponse} from 'next/server';
import {publicCustomer} from '../../../kb/supply/identity';
export const dynamic='force-dynamic';
export async function GET(){try{await publicCustomer().resolve();return NextResponse.json({error:'unified_knowledge_supply_required',next:'/api/knowledge/supply'},{status:409,headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'unauthenticated'},{status:401});}}
