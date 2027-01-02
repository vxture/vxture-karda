/** Stable-candidate host for actual vxtpl store/cases; the RC-only checker is unchanged. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

assert.equal(process.platform, 'linux');
assert.equal(process.env.GITHUB_ACTIONS, 'true');
const temporary = await realpath(process.env.RUNNER_TEMP);
const record = JSON.parse(await readFile(resolve(temporary, 'fw-review-stage.json'), 'utf8'));
assert.equal(record.frameworkSha, '1330c3c3a88035d2611c8c63b9ca0d987853d737');
assert.equal(record.productSha, '2eac7c321b98266171d1f7a23ffab810e8e3fc3d');
const consumer = await realpath(record.consumer), product = await realpath(record.stage);
const application = resolve(product, 'portals/app');
const fromApp = createRequire(resolve(application, 'package.json'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const files = { store: 'portals/app/app/product-host/ai-store.ts', ddl: 'deploy/database/ddl/incr/0005_ai_scope_state.sql', cases: 'scripts/framework-migration/vt05-postgres-cases.mjs' };
const inputs = await Promise.all(Object.entries(files).map(async ([key, file]) => ({ key, file, sha256: digest(await readFile(resolve(product, file))) })));
const installed = [];
for (const artifact of record.artifacts.filter(item => item.name.startsWith('@vxturestudio/ai-'))) {
  assert.equal(digest(await readFile(artifact.path)), artifact.sha256);
  const directory = await realpath(resolve(consumer, 'node_modules', artifact.name));
  const inside = relative(consumer, directory);
  assert.ok(inside.startsWith('node_modules/') && !isAbsolute(inside));
  const bytes = await readFile(resolve(directory, 'package.json'));
  assert.deepEqual(bytes, execFileSync('tar', ['-xOf', artifact.path, 'package/package.json'], { windowsHide: true }));
  const metadata = JSON.parse(bytes);
  assert.equal(metadata.name, artifact.name);
  assert.equal(metadata.private, false);
  assert.equal(metadata.version, '2.4.0');
  installed.push({ ...artifact, directory, metadata });
}
assert.equal(installed.length, 2);
const core = installed.find(item => item.name === '@vxturestudio/ai-framework');
const server = installed.find(item => item.name === '@vxturestudio/ai-framework-server');
assert.equal(server.metadata.dependencies[core.name], core.metadata.version);
const coreEntry = resolve(core.directory, core.metadata.exports['./contracts'].import);
const serverEntry = resolve(server.directory, server.metadata.exports['.'].node.import);
let resolvedCore;
for (const lookup of createRequire(serverEntry).resolve.paths(core.name)) {
  try { resolvedCore = await realpath(resolve(lookup, core.name)); break; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
assert.equal(resolvedCore, core.directory);
const contracts = await import(pathToFileURL(coreEntry));
const { createAiServer } = await import(pathToFileURL(serverEntry));
const { createAiScopeStore } = await import(pathToFileURL(resolve(product, files.store)));
const { verifyPostgresStore } = await import(pathToFileURL(resolve(product, files.cases)));
const fixture = await mkdtemp(resolve(consumer, 'stable-pg-types-'));
try {
  const storePath = resolve(product, files.store).replaceAll('\\', '/');
  await writeFile(resolve(fixture, 'store.mts'), [
    'import type { AiStore } from "@vxturestudio/ai-framework-server";',
    'import { createAiScopeStore } from ' + JSON.stringify(storePath) + ';',
    'const store: AiStore = createAiScopeStore(null!); void store;',
  ].join('\n'));
  await writeFile(resolve(fixture, 'tsconfig.json'), JSON.stringify({ compilerOptions: {
    target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true,
    noEmit: true, skipLibCheck: false, allowImportingTsExtensions: true, types: ['node'],
  }, files: ['store.mts'] }));
  execFileSync(process.execPath, [resolve(consumer, 'node_modules/typescript/bin/tsc'), '-p', resolve(fixture, 'tsconfig.json')], { stdio: 'inherit', windowsHide: true });
} finally { await rm(fixture, { recursive: true, force: true }); }
const adminUrl = new URL(process.env.VT05_POSTGRES_FIXTURE_URL);
assert.equal(adminUrl.protocol, 'postgresql:');
assert.equal(adminUrl.hostname, '127.0.0.1');
assert.equal(adminUrl.pathname, '/postgres');
assert.equal(adminUrl.username, 'postgres');
assert.ok(adminUrl.port && !adminUrl.search && !adminUrl.hash && !adminUrl.password);
const { Client } = fromApp('pg');
const { PrismaPg } = fromApp('@prisma/adapter-pg');
const { PrismaClient } = fromApp('@prisma/client');
const database = 'fw_stable_vxtpl_' + randomBytes(8).toString('hex');
const password = randomBytes(24).toString('hex');
const admin = new Client({ connectionString: adminUrl.href });
const databaseUrl = new URL(adminUrl); databaseUrl.pathname = '/' + database;
const dbAdmin = new Client({ connectionString: databaseUrl.href });
const serviceUrl = new URL(databaseUrl); serviceUrl.username = 'vxtpl_svc'; serviceUrl.password = password;
const clients = [];
const connect = () => {
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: serviceUrl.href }) });
  clients.push(client); return client;
};
let roleCreated = false, databaseCreated = false, dbConnected = false;
await admin.connect();
try {
  // Fails if the dedicated fixture already contains this real product role.
  await admin.query("CREATE ROLE vxtpl_svc LOGIN PASSWORD '" + password + "'"); roleCreated = true;
  await admin.query('CREATE DATABASE ' + database); databaseCreated = true;
  await dbAdmin.connect(); dbConnected = true;
  const ddl = await readFile(resolve(product, files.ddl), 'utf8');
  await dbAdmin.query(ddl); await dbAdmin.query(ddl);
  const service = new Client({ connectionString: serviceUrl.href }); await service.connect();
  try {
    for (const sql of ['DELETE FROM vxtpl_ai.scope_state', "UPDATE vxtpl_ai.scope_state SET scope_key='ai:'||repeat('f',64)", 'ALTER TABLE vxtpl_ai.scope_state ADD COLUMN fixture TEXT', 'CREATE TABLE vxtpl_ai.unauthorized (id INT)'])
      await assert.rejects(service.query(sql), { code: '42501' });
  } finally { await service.end(); }
  const checks = await verifyPostgresStore({ connect, createAiScopeStore, createAiServer, contracts });
  checks.unshift({ name: 'idempotent real product DDL and least-privilege service grants', passed: true });
  const result = { schemaVersion: 1, passed: true, scope: 'installed-unpublished-stable-candidate-disposable-postgres', frameworkSha: record.frameworkSha, frameworkSourceDigest: record.frameworkSourceDigest, productSha: record.productSha, checker: 'explicit-stable-host-original-RC-checker-unchanged', inputs, packages: installed.map(({ name, sha256, metadata }) => ({ name, version: metadata.version, sha256 })), typecheck: { strict: true, skipLibCheck: false, frameworkSourceAliases: false }, checks, livePlatform: false, productionMounted: false };
  const output = resolve(temporary, 'fw-review-output/vxtpl-ai'); await mkdir(output, { recursive: true });
  await writeFile(resolve(output, 'candidate.json'), JSON.stringify(result, null, 2) + '\n');
  console.log('Stable candidate: real vxtpl PostgreSQL store passed ' + checks.length + ' checks.');
} finally {
  try {
    await Promise.allSettled(clients.map(client => client.$disconnect()));
    if (dbConnected) await dbAdmin.end();
    if (databaseCreated) await admin.query('DROP DATABASE ' + database + ' WITH (FORCE)');
    if (roleCreated) await admin.query('DROP ROLE vxtpl_svc');
  } finally { await admin.end(); }
}
