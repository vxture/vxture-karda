import Link from 'next/link';
import {operationsReturn} from '../lib/config';
export const dynamic='force-dynamic';
export default async function Gate({searchParams}:{searchParams:Promise<{from?:string;reason?:string}>}){const p=await searchParams,from=operationsReturn(p.from??null),reason=p.reason;return <main className='mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-8'><h1 className='text-2xl font-semibold'>Karda 运营登录</h1><p>使用已获产品授权的员工账号进入。</p>{reason==='denied'?<p role='alert'>当前员工尚未获得本产品运营授权，请联系产品负责人。</p>:reason==='unavailable'?<p role='alert'>当前无法核验运营准入，请稍后重试。</p>:<p>请先登录员工账号。</p>}<Link className='rounded border p-3 text-center' href={'/operations/auth/login?'+new URLSearchParams({returnTo:from})}>使用 Accounts 员工身份登录</Link><Link href='/'>返回产品首页</Link></main>;}
