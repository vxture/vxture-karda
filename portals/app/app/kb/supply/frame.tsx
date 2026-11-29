'use client';
import Link from 'next/link';
import { ShellViewport, ShellHeader, ShellBrand, ShellPageContainer } from '@vxture/design-system';
import SupplyPanel from './panel';
export default function SupplyFrame() { return <ShellViewport header={<ShellHeader leading={<ShellBrand href='/knowledge-service-center' label='Karda' logoSrc='/brand/vxture-logo.png'/>} trailing={<Link href='/'>知识工作台</Link>}/>} sidebar={<nav className='space-y-3 p-4'><Link href='/knowledge-service-center'>知识服务中心</Link><Link className='block' href='/knowledge-core'>知识维护</Link></nav>} sidebarMode='expanded'><ShellPageContainer className='min-w-0'><SupplyPanel /></ShellPageContainer></ShellViewport>; }
