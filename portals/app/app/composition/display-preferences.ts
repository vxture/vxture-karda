import { parseDisplayPreferences, type DisplayPreferences, type PreferenceStoragePort } from '@vxturestudio/app-framework/shell/preferences';

export const DISPLAY_NAMESPACE = 'karda-display';
export const DISPLAY_LOCALES = ['zh-CN', 'en-US'] as const;
export const DEFAULT_DISPLAY_PREFERENCES: DisplayPreferences = Object.freeze({
  mode: 'light', density: 'default', fontSize: 'default',
  locale: 'zh-CN', contentWidth: 'default',
});

/** Carry existing display choices into FW; no identity or permissions are stored here. */
export function migrateDisplayPreferences(storage: PreferenceStoragePort): void {
  try {
    if (storage.getItem(DISPLAY_NAMESPACE)) return;
    const choose = <T extends string>(key: string, values: readonly T[], fallback: T): T => {
      const saved = storage.getItem(key); return values.includes(saved as T) ? saved as T : fallback;
    };
    const value = parseDisplayPreferences({
      ...DEFAULT_DISPLAY_PREFERENCES,
      mode: choose('theme-storage', ['light', 'dark', 'system'], 'light'),
      density: choose('vx-density', ['compact', 'default', 'comfortable'], 'default'),
      fontSize: choose('vx-fontsize', ['small', 'default', 'large'], 'default'),
      locale: choose('karda-locale', DISPLAY_LOCALES, 'zh-CN'),
    }, DISPLAY_LOCALES);
    storage.setItem(DISPLAY_NAMESPACE, JSON.stringify(value));
  } catch { /* Display storage can be unavailable. FW keeps its usable defaults. */ }
}

/** Run the same migration before FW's first-paint bootstrap. */
export const DISPLAY_MIGRATION_SCRIPT = "try{if(!localStorage.getItem('karda-display')){var p={mode:'light',density:'default',fontSize:'default',locale:'zh-CN',contentWidth:'default'};for(var x of [['mode','theme-storage',['light','dark','system']],['density','vx-density',['compact','default','comfortable']],['fontSize','vx-fontsize',['small','default','large']],['locale','karda-locale',['zh-CN','en-US']]]){var v=localStorage.getItem(x[1]);if(x[2].includes(v))p[x[0]]=v;}localStorage.setItem('karda-display',JSON.stringify(p));}}catch(_){}";
