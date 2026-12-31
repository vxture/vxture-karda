"use client";
import { createContext, useContext, useState, type ReactNode } from 'react';
import { FullscreenProvider } from '@vxture/design-system';
import { AppPreferencesProvider } from '@vxturestudio/app-framework/shell/preferences/react';
import { createPreferenceAdapter, type PreferenceAdapter } from '@vxturestudio/app-framework/shell/preferences';
import { DEFAULT_DISPLAY_PREFERENCES, DISPLAY_LOCALES, DISPLAY_NAMESPACE, migrateDisplayPreferences } from './composition/display-preferences';
const PreferencesContext = createContext<PreferenceAdapter | null>(null);
export function useDisplayPreferences(): PreferenceAdapter {
  const adapter = useContext(PreferencesContext);
  if (!adapter) throw Error('Product preferences provider required');
  return adapter;
}
export function Providers({ children }: { children: ReactNode }) {
  const [adapter] = useState(() => createPreferenceAdapter({
    namespace: DISPLAY_NAMESPACE, locales: DISPLAY_LOCALES, defaults: DEFAULT_DISPLAY_PREFERENCES,
    storage: {
      getItem(key) {
        if (typeof window === 'undefined') return null;
        migrateDisplayPreferences(localStorage); return localStorage.getItem(key);
      },
      setItem(key, value) { if (typeof window !== 'undefined') localStorage.setItem(key, value); },
    },
    events: { subscribe(listener) {
      const changed = (event: StorageEvent) => { if (event.storageArea === localStorage) listener(event.key); };
      window.addEventListener('storage', changed); return () => window.removeEventListener('storage', changed);
    } },
  }));
  return <PreferencesContext.Provider value={adapter}>
    <AppPreferencesProvider adapter={adapter} initial={DEFAULT_DISPLAY_PREFERENCES} locales={DISPLAY_LOCALES}>
      <FullscreenProvider>{children}</FullscreenProvider>
    </AppPreferencesProvider>
  </PreferencesContext.Provider>;
}
