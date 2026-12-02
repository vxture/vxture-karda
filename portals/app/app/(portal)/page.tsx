import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';
/** Tenant entry never resumes the retired metrics dashboard. */
export default function Page(){redirect('/knowledge?as=customer');}
