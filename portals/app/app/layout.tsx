import { createPreferenceBootstrap } from '@vxturestudio/app-framework/shell/preferences/bootstrap';
import { DEFAULT_DISPLAY_PREFERENCES, DISPLAY_LOCALES, DISPLAY_NAMESPACE, DISPLAY_MIGRATION_SCRIPT } from './composition/display-preferences';
import type { ReactNode } from "react";
import { Providers } from "./providers";
import { BRAND } from "@karda/shared/brand";
import { serverLocale } from "./_i18n/server-locale";
import "@vxture/design-system/styles/fonts.css";
import "./globals.css";

function themeScript(): string {
  return DISPLAY_MIGRATION_SCRIPT + createPreferenceBootstrap({
    namespace: DISPLAY_NAMESPACE, initial: DEFAULT_DISPLAY_PREFERENCES, locales: DISPLAY_LOCALES,
  });
}

export const metadata = {
  title: BRAND.displayName,
  description: `${BRAND.displayName} - a Vxture product`,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const bootstrap = themeScript();
  // TD-014:cookie 让首个字节的 <html lang> 就正确;客户端切换后仍由 Provider 补印。
  const locale = await serverLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {bootstrap && <script dangerouslySetInnerHTML={{ __html: bootstrap }} />}
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
