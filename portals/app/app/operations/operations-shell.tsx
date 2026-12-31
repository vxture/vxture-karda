'use client';
import type {ReactNode} from 'react';
import {FrameworkShell} from '../_shell/FrameworkShell';
import {LocaleProvider} from '../_shell/locale';
/** Management has its own plane; the knowledge implementation is shared. */
export default function OperationsShell({children,active}:{children:ReactNode;active:string}){
 return <LocaleProvider><FrameworkShell operations contextKey={active}>{children}</FrameworkShell></LocaleProvider>;
}
