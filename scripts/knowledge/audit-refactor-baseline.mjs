// B0 inventory and compatibility evidence. No network, database, or application boot.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const MANIFEST = 'scripts/knowledge/refactor-capabilities.json';
const SNAPSHOT = 'docs/70-workplan/261-b0-refactor-baseline-20261231.json';
const APP = 'portals/app/app/';
const PURE_MODULES = new Set([
  `${APP}_shell/nav.ts`,
  `${APP}kb/core/contract.ts`,
  `${APP}kb/core/provenance.ts`,
  `${APP}kb/core/review-policy.ts`,
  `${APP}kb/configuration/contract.ts`,
  `${APP}kb/supply/contract.ts`,
  `${APP}kb/workbench/context.ts`,
]);
const REFERENCE_FIELDS = ['pages', 'routes', 'implementation', 'workers', 'tests'];
const sha256 = value => createHash('sha256').update(value).digest('hex');
const slash = value => value.replaceAll('\\', '/');

async function walk(root, folder) {
  const entries = await readdir(join(root, folder), { withFileTypes: true });
  const result = [];
  for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : 1)) {
    if (['node_modules', '.git', '.next', 'dist', 'target'].includes(entry.name)) continue;
    const name = `${folder}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await walk(root, name));
    else result.push(name);
  }
  return result;
}

// Execute only the reviewed pure entry allowlist. App routes and runtimes are never imported.
async function pureModule(root, file, cache = new Map()) {
  if (!PURE_MODULES.has(file)) throw Error(`unreviewed_pure_module:${file}`);
  if (cache.has(file)) return cache.get(file);
  let source = stripTypeScriptTypes(await readFile(join(root, file), 'utf8'));
  for (const match of [...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)]) {
    const specifier = match[1];
    if (specifier === 'node:crypto') continue;
    if (!specifier.startsWith('.')) throw Error(`external_pure_import:${file}:${specifier}`);
    let target = slash(relative(root, resolve(root, dirname(file), specifier)));
    if (!extname(target)) target += '.ts';
    const dependency = await pureModule(root, target, cache);
    source = source.replaceAll(`'${specifier}'`, JSON.stringify(dependency.url))
      .replaceAll(`"${specifier}"`, JSON.stringify(dependency.url));
  }
  if (/\bimport\s*\(/.test(source)) throw Error(`dynamic_pure_import:${file}`);
  const url = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
  const result = { url, exports: await import(url) };
  cache.set(file, result);
  return result;
}

function outcome(work) {
  try { return { ok: true, value: work() }; }
  catch (error) { return { ok: false, error: error.message }; }
}

export function validateCoverage(manifest, navigation, tables, files) {
  const errors = [];
  const ids = new Set();
  const keys = new Map();
  for (const capability of manifest.capabilities) {
    if (ids.has(capability.id)) errors.push(`duplicate_capability:${capability.id}`);
    ids.add(capability.id);
    for (const field of ['label', 'status', 'targetBatch', 'preservation']) {
      if (!capability[field]) errors.push(`missing_${field}:${capability.id}`);
    }
    for (const field of ['pages', 'routes', 'implementation', 'tests', 'tables']) {
      if (!Array.isArray(capability[field]) || !capability[field].length) {
        errors.push(`empty_${field}:${capability.id}`);
      }
    }
    for (const field of REFERENCE_FIELDS) {
      for (const file of capability[field] ?? []) {
        if (!files.has(file)) errors.push(`missing_file:${capability.id}:${file}`);
      }
    }
    for (const table of capability.tables ?? []) {
      if (!tables.has(table)) errors.push(`missing_table:${capability.id}:${table}`);
    }
    for (const key of capability.navigationKeys) {
      if (keys.has(key)) errors.push(`duplicate_navigation:${key}`);
      keys.set(key, capability.id);
    }
  }
  const actual = navigation.flatMap(section => section.items.map(item => item.key));
  if (navigation.length !== manifest.navigation.groups || actual.length !== manifest.navigation.items) {
    errors.push('navigation_shape_changed');
  }
  for (const key of actual) if (!keys.has(key)) errors.push(`unmapped_navigation:${key}`);
  for (const key of keys.keys()) if (!actual.includes(key)) errors.push(`removed_navigation:${key}`);
  for (const surface of manifest.surfaces) {
    for (const file of surface.pages) if (!files.has(file)) errors.push(`missing_surface:${surface.id}:${file}`);
  }
  for (const item of manifest.legacyDisposition ?? []) {
    if (!files.has(item.file)) errors.push(`unreviewed_legacy_removal:${item.file}`);
  }
  return errors;
}

export function compatibilityProblems(current, baseline) {
  const errors = [];
  if (!isDeepStrictEqual(current.contracts, baseline.contracts)) errors.push('contract_snapshot_changed');
  if (!isDeepStrictEqual(current.navigation, baseline.navigation)) errors.push('navigation_contract_changed');
  const tables = new Set(current.database.tables);
  for (const table of baseline.database.tables) if (!tables.has(table)) errors.push(`baseline_table_removed:${table}`);
  const routes = new Map(current.routes.map(route => [route.file, route]));
  for (const previous of baseline.routes) {
    // Old platform adapters are migration evidence, not authority over FW contracts.
    if (previous.ownership === 'fw-migration') continue;
    const route = routes.get(previous.file);
    if (!route) errors.push(`baseline_route_removed:${previous.file}`);
    else for (const method of previous.methods) {
      if (!route.methods.includes(method)) errors.push(`baseline_method_removed:${previous.file}:${method}`);
    }
  }
  return errors;
}

async function captureContracts(root) {
  const cache = new Map();
  const load = async file => (await pureModule(root, APP + file, cache)).exports;
  const core = await load('kb/core/contract.ts');
  const supply = await load('kb/supply/contract.ts');
  const config = await load('kb/configuration/contract.ts');
  const review = await load('kb/core/review-policy.ts');
  const context = await load('kb/workbench/context.ts');
  const nav = await load('_shell/nav.ts');
  const id = '11111111-1111-4111-8111-111111111111';
  const actor = {
    productOwner: true, realm: 'workforce', subject: 'baseline-owner',
    space: core.PLATFORM_SPACE, kind: 'platform', tenant: null, workspace: null,
    stamp: 'synthetic-b0-only', actions: {},
  };
  const source = { kind: 'source', title: 'Baseline source', body: 'Source text',
    uri: 'https://example.invalid/source', rights: 'synthetic fixture', validity: 'current' };
  const navigation = nav.NAV_SECTIONS.map(section => ({
    titleKey: section.titleKey,
    items: section.items.map(item => ({
      key: item.key, labelKey: item.labelKey, legacyHref: item.href,
      customer: nav.portalDestination(item.key, 'customer', { id }),
      workforce: nav.portalDestination(item.key, 'workforce', { id }),
    })),
  }));
  const defaults = config.effective([]);
  return {
    navigation,
    contracts: {
      core: {
        kinds: core.KINDS, platformSpace: core.PLATFORM_SPACE,
        stableId: core.stableId('karda:b0:compatibility'),
        canonicalFingerprint: core.fingerprint({ z: 2, a: { b: 1, a: 0 } }),
        source: core.content(source),
        rejectedSource: outcome(() => core.content({ ...source, uri: 'http://example.invalid/source' })),
        rejectedLocator: outcome(() => core.content({ kind: 'fact', title: 'Fact', body: 'text',
          sourceRevisionId: id, startOffset: 10, endOffset: 2 })),
      },
      supply: {
        actions: supply.ACTIONS,
        request: supply.invocation({ requestId: id, action: 'search', query: '  baseline query  ' }),
        budgetDenied: outcome(() => supply.invocation({ requestId: id, action: 'search', topK: 101 })),
        forgedIdentityDenied: outcome(() => supply.invocation({ requestId: id, action: 'search', tenant: 'forged' })),
      },
      configuration: {
        schema: config.REGISTRY_VERSION, keys: Object.keys(config.REGISTRY).sort(),
        openKeys: config.OPEN_KEYS, defaults: defaults.values,
        personalWritable: config.writableKey('production.automaticEnabled', 'personal'),
        personalExcluded: config.effective([{ level: 'personal', scope_key: 'synthetic', revision: 1,
          values: { 'production.automaticEnabled': !defaults.values['production.automaticEnabled'] } }]).values,
      },
      review: {
        ownerConfirmation: review.reviewDecision(actor, ['workforce:baseline-owner'], true),
        implicitSelfReview: outcome(() => review.reviewDecision(actor, ['workforce:baseline-owner'], false)),
        customerOwner: outcome(() => review.reviewDecision({ ...actor, realm: 'customer', kind: 'tenant' }, [], true)),
        collaborativeOwner: outcome(() => review.reviewDecision({ ...actor, collaboration: { kb: id } }, [], true)),
      },
      context: {
        realms: context.REALMS,
        rejectedRealm: context.knowledgeRealm('administrator'),
        customerHref: context.knowledgeHref('customer', 'libraries', { id }),
        workforceEndpoint: context.workbenchEndpoint('workforce', 'core', 'baseline-stamp'),
      },
    },
  };
}

function routeMethods(source) {
  const methods = new Set();
  for (const match of source.matchAll(/\bexport\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g)) methods.add(match[1]);
  for (const match of source.matchAll(/\bexport\s*\{([^}]+)\}/g)) {
    for (const method of match[1].match(/\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g) ?? []) methods.add(method);
  }
  return [...methods].sort();
}

export async function collectBaseline(root = ROOT) {
  const manifest = JSON.parse(await readFile(join(root, MANIFEST), 'utf8'));
  const appFiles = await walk(root, 'portals/app/app');
  const ddlFiles = await walk(root, 'deploy/database/ddl');
  const baselineSql = await readFile(join(root, 'deploy/database/ddl/00_baseline.sql'), 'utf8');
  const tables = [...new Set([...baselineSql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*)/gi)].map(match => match[1]))].sort();
  const referenced = [...new Set([
    MANIFEST, ...manifest.capabilities.flatMap(capability => REFERENCE_FIELDS.flatMap(field => capability[field] ?? [])),
    ...manifest.surfaces.flatMap(surface => surface.pages),
    ...(manifest.legacyDisposition ?? []).map(item => item.file),
    ...PURE_MODULES, 'portals/app/instrumentation.ts', 'portals/app/prisma/schema.prisma',
    'deploy/database/ddl/00_baseline.sql', 'deploy/database/ddl/98_column_locks.sql',
    'portals/app/package.json', 'package.json', 'pnpm-lock.yaml', '.github/workflows/ci.yml',
    'scripts/knowledge/audit-refactor-baseline.mjs', 'scripts/knowledge/audit-refactor-baseline.test.mjs',
  ])].sort();
  const files = new Set([...appFiles, ...ddlFiles]);
  for (const file of referenced) {
    try { await readFile(join(root, file)); files.add(file); } catch { /* reported by validator */ }
  }
  const captured = await captureContracts(root);
  const validation = validateCoverage(manifest, captured.navigation, new Set(tables), files);
  if (validation.length) throw Error(validation.join('\n'));
  const routes = [];
  for (const file of appFiles.filter(file => file.endsWith('/route.ts'))) {
    const source = await readFile(join(root, file), 'utf8');
    const url = '/' + file.slice(APP.length).replace(/\/route\.ts$/, '').split('/').filter(part => !/^\(.+\)$/.test(part)).join('/');
    const ownership = manifest.fwOwnedRouteUrls.includes(url) ? 'fw-migration' : 'product-business';
    routes.push({ file, url, ownership, methods: routeMethods(source),
      retirementMarker: /unified_knowledge_supply_required|unified_knowledge_core_required|retired/.test(source) });
  }
  const fileDigests = [];
  for (const file of referenced) fileDigests.push({ file, sha256: sha256(await readFile(join(root, file))) });
  const schema = await readFile(join(root, 'portals/app/prisma/schema.prisma'), 'utf8');
  const app = JSON.parse(await readFile(join(root, 'portals/app/package.json'), 'utf8'));
  const lock = await readFile(join(root, 'pnpm-lock.yaml'), 'utf8');
  const dsLock = lock.match(/['"]?@vxture\/design-system['"]?:\s*\r?\n\s+specifier:\s*([^\r\n]+)/);
  if (dsLock?.[1].trim() !== app.dependencies['@vxture/design-system']) {
    throw Error('design_system_manifest_lock_mismatch');
  }
  const instrumentation = await readFile(join(root, 'portals/app/instrumentation.ts'), 'utf8');
  const startupHooks = [];
  for (const match of instrumentation.matchAll(/\{\s*(start\w+)\s*\}\s*=\s*await import\(["']\.\/([^"']+)["']\)/g)) {
    const file = `portals/app/${match[2]}.ts`;
    const source = await readFile(join(root, file), 'utf8');
    const isNoop = new RegExp(`export function ${match[1]}\\(\\)\\s*\\{\\s*\\}`).test(source);
    startupHooks.push({ symbol: match[1], file, kind: isNoop ? 'retired-noop-entry-with-retained-helpers' : 'startup-wiring-runtime-not-reaccepted' });
  }
  return {
    schemaVersion: 1, kind: 'karda-b0-static-and-pure-contract-baseline',
    evidence: { baselineCommit: manifest.baselineCommit, productionDataRead: false,
      applicationTestsRun: false, databaseTestsRun: false, installedPackagesVerified: false,
      inventoryIsNotDeadCodeProof: true },
    counts: {
      navigationGroups: captured.navigation.length, navigationItems: captured.navigation.flatMap(section => section.items).length,
      capabilities: manifest.capabilities.length, appSourceFiles: appFiles.filter(file => /\.tsx?$/.test(file) && !file.includes('.test.')).length,
      testFiles: appFiles.filter(file => file.includes('.test.') && /\.tsx?$/.test(file)).length,
      apiRouteFiles: routes.filter(route => route.file.startsWith(`${APP}api/`)).length,
      allRouteFiles: routes.length, baselineTables: tables.length,
      prismaModels: [...schema.matchAll(/^model\s+\w+\s*\{/gm)].length,
      incrementalSql: ddlFiles.filter(file => /\/incr\/.*\.sql$/.test(file)).length,
    },
    dependencies: {
      designSystem: app.dependencies['@vxture/design-system'], designSystemLockSpecifier: dsLock?.[1].trim() ?? null,
      shared: app.dependencies['@vxture/shared'],
      frameworkInstalledInManifest: Object.keys(app.dependencies).filter(key => key.startsWith('@vxturestudio/')),
      frameworkCandidate: manifest.frameworkCandidate,
    },
    navigation: captured.navigation, contracts: captured.contracts,
    capabilities: manifest.capabilities, surfaces: manifest.surfaces,
    legacyDisposition: manifest.legacyDisposition ?? [], startupHooks,
    database: { tables, schemas: [...new Set(tables.map(table => table.split('.')[0]))].sort() },
    routes, fileDigests,
  };
}

async function main() {
  const mode = process.argv[2];
  if (!['--write', '--check'].includes(mode)) throw Error('usage: node scripts/knowledge/audit-refactor-baseline.mjs --write|--check');
  const baseline = await collectBaseline();
  if (mode === '--write') {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, windowsHide: true, encoding: 'utf8' }).trim();
    if (head !== baseline.evidence.baselineCommit) throw Error('baseline_head_changed: reviewed baseline commit required');
    await writeFile(join(ROOT, SNAPSHOT), JSON.stringify(baseline, null, 2) + '\n');
    console.log(`[refactor-baseline] captured ${baseline.counts.capabilities} capabilities, ${baseline.counts.navigationItems} navigation items, ${baseline.counts.baselineTables} tables`);
  } else {
    const stored = JSON.parse(await readFile(join(ROOT, SNAPSHOT), 'utf8'));
    const problems = compatibilityProblems(baseline, stored);
    if (problems.length) throw Error(problems.join('\n'));
    console.log(`[refactor-baseline] OK - coverage and pure contract snapshots match; application/PG/package acceptance not run`);
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(`[refactor-baseline] ${error.message}`); process.exitCode = 1; });
}
