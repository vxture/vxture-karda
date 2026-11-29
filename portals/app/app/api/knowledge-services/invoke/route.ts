import {NextResponse} from 'next/server';
import {publicCustomer} from '../../../kb/supply/identity';
export const dynamic='force-dynamic';
async function retired(){try{await publicCustomer().resolve();return NextResponse.json({error:'unified_knowledge_supply_required',next:'/api/knowledge/supply',page:'/knowledge-service-center'},{status:409,headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'unauthenticated'},{status:401,headers:{'Cache-Control':'no-store'}});}}
export async function GET(){return retired();}
export async function POST(){return retired();}
