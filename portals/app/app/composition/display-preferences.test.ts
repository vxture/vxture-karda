import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { DISPLAY_MIGRATION_SCRIPT, DISPLAY_NAMESPACE, migrateDisplayPreferences } from './display-preferences';

function storage(initial: Record<string,string>) {
  const values = new Map(Object.entries(initial));
  return { values, getItem: (key:string) => values.get(key) ?? null, setItem: (key:string,value:string) => { values.set(key,value); } };
}
test('existing display choices survive both first paint and the mounted FW provider', () => {
  const initial = {'theme-storage':'dark','vx-density':'compact','vx-fontsize':'large','karda-locale':'en-US'};
  const mounted = storage(initial), firstPaint = storage(initial);
  migrateDisplayPreferences(mounted);
  runInNewContext(DISPLAY_MIGRATION_SCRIPT, {localStorage:firstPaint});
  const result = JSON.parse(mounted.getItem(DISPLAY_NAMESPACE)!);
  assert.deepEqual(result, {mode:'dark',density:'compact',fontSize:'large',locale:'en-US',contentWidth:'default'});
  assert.equal(firstPaint.getItem(DISPLAY_NAMESPACE),mounted.getItem(DISPLAY_NAMESPACE));
  assert.equal(mounted.getItem('karda-locale'),'en-US');
});
test('an existing FW preference document takes precedence over legacy storage', () => {
  const current = '{"mode":"system","density":"comfortable","fontSize":"small","locale":"zh-CN","contentWidth":"wide"}';
  const saved = storage({[DISPLAY_NAMESPACE]:current,'theme-storage':'dark'});
  migrateDisplayPreferences(saved); runInNewContext(DISPLAY_MIGRATION_SCRIPT,{localStorage:saved});
  assert.equal(saved.getItem(DISPLAY_NAMESPACE),current);
});
test('unsupported old choices fall back consistently and unavailable storage remains optional', () => {
  const invalid = {'theme-storage':'other','vx-density':'large','vx-fontsize':'huge','karda-locale':'fr-FR'};
  const a=storage(invalid),b=storage(invalid);migrateDisplayPreferences(a);runInNewContext(DISPLAY_MIGRATION_SCRIPT,{localStorage:b});
  assert.equal(a.getItem(DISPLAY_NAMESPACE),b.getItem(DISPLAY_NAMESPACE));
  assert.equal(JSON.parse(a.getItem(DISPLAY_NAMESPACE)!).mode,'light');
  const unavailable={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};
  assert.doesNotThrow(()=>migrateDisplayPreferences(unavailable));
  assert.doesNotThrow(()=>runInNewContext(DISPLAY_MIGRATION_SCRIPT,{localStorage:unavailable}));
});
