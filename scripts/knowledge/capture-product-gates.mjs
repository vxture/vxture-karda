/** Actual KARDA gate pages, captured from its built candidate image; no fixture UI or real login. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
assert.equal(process.platform, 'linux'); assert.equal(process.env.GITHUB_ACTIONS, 'true');
const temporary = await realpath(process.env.RUNNER_TEMP);
const framework = await realpath(resolve(process.cwd(), 'temp/fw-gate-source'));
const { chromium } = createRequire(resolve(framework, 'package.json'))('playwright');
const stage = JSON.parse(await readFile(resolve(temporary, 'fw-runtime-stage.json'), 'utf8'));
const output = resolve(temporary, 'karda-gate-review'); await mkdir(output, { recursive: true });
const container = 'karda-gate-review-' + process.env.GITHUB_RUN_ID; assert.match(container, /^karda-gate-review-\d+$/);
const docker = args => execFileSync('docker', args, { encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 4 * 1024 * 1024 }).trim();
const env = { OIDC_RP_ENABLED: 'on', OIDC_ISSUER: 'http://127.0.0.1:1', OIDC_CLIENT_ID: 'gate-review-customer', OIDC_CLIENT_SECRET: 'isolated-gate-review-customer', OIDC_REDIRECT_URI: 'https://127.0.0.1:3240/auth/callback', OIDC_POST_LOGOUT_REDIRECT_URI: 'https://127.0.0.1:3240/', NEXT_PUBLIC_APP_URL: 'https://127.0.0.1:3240', KARDA_OPS_ENABLED: 'on', KARDA_OPS_CLIENT_ID: 'gate-review-workforce', KARDA_OPS_CLIENT_SECRET: 'isolated-gate-review-workforce', KARDA_OPS_PRODUCT_ID: '11111111-1111-4111-8111-111111111111' };
const report = { schemaVersion: 1, passed: false, scope: 'actual-KARDA-candidate-gate-pages-no-authenticated-data-or-live-SSO', sourceSha: stage.sourceSha, frameworkSha: stage.frameworkSha, designSystem: stage.designSystem, packages: stage.packages, cases: [], screenshots: [], sourceFiles: [], outboundRequests: [], pageErrors: [], productData: 'none-anonymous-real-gates', humanVisualAcceptance: 'prior-gate-revision-accepted;updated-cohort-engineering-only', tlsAcceptance: false };
for (const file of ['portals/app/app/access/product-branding.ts', 'portals/app/app/access/product-gate.tsx', 'portals/app/app/_shell/FrameworkShell.tsx', 'portals/app/app/_i18n/messages/entry.ts']) report.sourceFiles.push({ file, sha256: createHash('sha256').update(await readFile(resolve(stage.stage, file))).digest('hex') });
let browser;
try {
  const args = ['run', '--detach', '--name', container, '--network', 'host'];
  for (const [name, value] of Object.entries(env)) args.push('--env', name + '=' + value);
  args.push('karda-gate-review:ci'); docker(args);
  let ready = false; for (let i = 0; i < 90; i++) { try { if ((await fetch('http://127.0.0.1:3240/api/health')).ok) { ready = true; break; } } catch {} await delay(500); }
  assert.ok(ready, 'Product image unavailable'); browser = await chromium.launch({ headless: true }); report.browser = browser.version();
  for (const locale of ['zh-CN', 'en-US']) for (const width of [1440, 768, 390, 360]) {
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 900 : 1100 }, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, reducedMotion: 'reduce' });
    await context.addInitScript(locale => localStorage.setItem('karda-display', JSON.stringify({ mode: 'light', density: 'default', fontSize: 'default', locale, contentWidth: 'default' })), locale);
    await context.route('**/*', async route => { const target = new URL(route.request().url()); if (target.origin === 'http://127.0.0.1:3240' || ['data:', 'blob:'].includes(target.protocol)) return route.continue(); report.outboundRequests.push(target.origin + target.pathname); await route.abort(); });
    const page = await context.newPage(); page.on('pageerror', e => report.pageErrors.push(e.message));
    for (const [name, path, slogan] of [['customer-entry', '/gate?from=%2Fknowledge%3Fas%3Dcustomer', 'AGENT KNOWLEDGE'], ['customer-knowledge', '/knowledge?as=customer', 'AGENT KNOWLEDGE'], ['workforce-entry', '/operations/gate?from=%2Foperations', 'PRODUCT OPERATIONS']]) {
      await page.goto('http://127.0.0.1:3240' + path);
      await page.locator('.vxf-gate-card').waitFor(); await page.locator('.vxf-gate-page[lang="' + locale + '"]').waitFor();
      await page.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
      const measurements = await page.evaluate(() => {
        const slogan = document.querySelector('.vxf-gate-positioning'), card = document.querySelector('.vxf-gate-card'), values = document.querySelector('.vxf-gate-description');
        const info = element => { const r = element.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, width: r.width }; };
        return { slogan: slogan?.textContent, values: values ? [...values.querySelectorAll('p')].map(p => p.textContent) : [], above: slogan && card && info(slogan).bottom <= info(card).top, below: card && values && info(card).bottom <= info(values).top, sloganOutsideCard: !!slogan && !card.contains(slogan), valuesOutsideCard: !!values && !card.contains(values), overflow: document.documentElement.scrollWidth > innerWidth, card: card && info(card), bodyFont: getComputedStyle(document.body).fontFamily, h1: card?.querySelector('h1')?.textContent, testControls: document.querySelectorAll('[data-fixture-controls],[data-ds-reference]').length };
      });
      assert.equal(measurements.slogan, slogan); assert.deepEqual(measurements.values, ['\u8ba9\u77e5\u8bc6\u76f8\u8fde\u3000\u8ba9\u667a\u80fd\u6709\u636e', 'CONNECTED KNOWLEDGE. GROUNDED INTELLIGENCE.']);
      for (const key of ['above', 'below', 'sloganOutsideCard', 'valuesOutsideCard']) assert.equal(measurements[key], true, name + ':' + key);
      assert.equal(measurements.overflow, false); assert.equal(measurements.testControls, 0); assert.ok(measurements.card.left >= 0 && measurements.card.right <= width);
      const file = name + '-' + locale + '-' + width + '.png'; await page.screenshot({ path: resolve(output, file), fullPage: true });
      report.screenshots.push({ file, sha256: createHash('sha256').update(await readFile(resolve(output, file))).digest('hex') }); report.cases.push({ name, path, locale, width, measurements });
    }
    await context.close();
  }
  assert.deepEqual(report.outboundRequests, []); assert.deepEqual(report.pageErrors, []); report.passed = true;
} catch (error) { report.error = error.message; throw error; }
finally {
  await browser?.close();
  try { await writeFile(resolve(output, 'container.log'), docker(['logs', container])); } catch {}
  try { docker(['rm', '--force', container]); } catch {}
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log('Actual KARDA gates verified: ' + report.cases.length + ' routes/locales/viewports with both information blocks outside the card.');
