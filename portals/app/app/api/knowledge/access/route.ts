import {cookies} from 'next/headers';
import {NextResponse} from 'next/server';
import {getOidcConfig} from '../../../auth/lib/config';
import {resolveSessionUser} from '../../../auth/lib/session';
import {customerEntryState} from '../../../kb/workbench/entry-access';
export const dynamic='force-dynamic';
export async function GET(){try{const cfg=getOidcConfig();const sid=(await cookies()).get(cfg.cookieName)?.value;const resolved=await resolveSessionUser(cfg,sid);const result=customerEntryState(resolved);return NextResponse.json(result.body,{status:result.status,headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'identity_unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}}
