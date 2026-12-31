/** Non-production image runtime acceptance. Runs only on disposable GitHub Linux services. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
assert.equal(process.platform, 'linux'); assert.equal(process.env.GITHUB_ACTIONS, 'true');
const temporary = await realpath(process.env.RUNNER_TEMP);
const stage = JSON.parse(await readFile(resolve(temporary, 'fw-runtime-stage.json'), 'utf8'));
const output = resolve(temporary, 'fw-runtime-output'); await mkdir(output, { recursive: true });
const image = 'karda-fw-runtime:ci', container = 'karda-fw-runtime-' + process.env.GITHUB_RUN_ID;
assert.match(container, /^karda-fw-runtime-[0-9]+$/);
const volume = container + '-objects', redisService = process.env.FW_RUNTIME_REDIS_CONTAINER;
assert.match(redisService, /^[a-f0-9]{64}$/);
const run = (file, args, options = {}) => execFileSync(file, args, { windowsHide: true, timeout: 30000, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, ...options });
const docker = (...args) => run('docker', args).trim();
const inImage = (file, args = [], input) => run('docker', ['exec', ...(input ? ['-i'] : []), container, file, ...args], input ? { input } : {});
const dbUrl = 'postgresql://postgres@127.0.0.1:5432/karda_p3_test';
const schemaSql = "SELECT json_build_object('tables',(SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname !~ '^pg_' AND n.nspname NOT IN ('information_schema','public')), 'constraints',(SELECT md5(string_agg(n.nspname||'.'||c.relname||':'||p.conname||':'||pg_get_constraintdef(p.oid),E'\\n' ORDER BY n.nspname,c.relname,p.conname)) FROM pg_constraint p JOIN pg_class c ON c.oid=p.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname NOT IN ('information_schema','public')))";
const schema = () => JSON.parse(run('psql', [dbUrl, '-At', '-v', 'ON_ERROR_STOP=1', '-c', schemaSql]));
const report = { schemaVersion: 1, passed: false, scope: 'unpublished-candidate-isolated-image-runtime-not-production-or-live-platform', sourceSha: stage.sourceSha, frameworkSha: stage.frameworkSha, packages: stage.packages, candidateLockSha256: stage.candidateLockSha256, checks: [], endpoints: [], imagePublished: false, productionChanged: false, realSso: false, ingress: 'loopback-http-behind-forwarded-https-fixture-not-TLS-acceptance', humanVisualAcceptance: 'pending' };
const passed = name => report.checks.push({ name, passed: true });
const environment = {
  DATABASE_URL: 'postgresql://karda_svc@127.0.0.1:5432/karda_p3_test', REDIS_URL: 'redis://127.0.0.1:6379/15',
  KARDA_OBJECT_ROOT: '/var/lib/karda/objects', OIDC_RP_ENABLED: 'on', OIDC_ISSUER: 'http://127.0.0.1:1',
  OIDC_CLIENT_ID: 'runtime-customer', OIDC_CLIENT_SECRET: 'isolated-runtime-customer-fixture',
  OIDC_REDIRECT_URI: 'https://127.0.0.1:3240/auth/callback', OIDC_POST_LOGOUT_REDIRECT_URI: 'https://127.0.0.1:3240/',
  NEXT_PUBLIC_APP_URL: 'https://127.0.0.1:3240', KARDA_OPS_ENABLED: 'on', KARDA_OPS_CLIENT_ID: 'runtime-workforce',
  KARDA_OPS_CLIENT_SECRET: 'isolated-runtime-workforce-fixture', KARDA_OPS_PRODUCT_ID: '11111111-1111-4111-8111-111111111111',
};
function start() {
  const args = ['run', '--detach', '--name', container, '--network', 'host', '--mount', 'type=volume,src=' + volume + ',dst=/var/lib/karda/objects'];
  for (const [key, value] of Object.entries(environment)) args.push('--env', key + '=' + value);
  args.push(image); docker(...args);
}
async function get(route, headers = {}) { return fetch('http://127.0.0.1:3240' + route, { redirect: 'manual', headers: { 'x-forwarded-proto': 'https', host: '127.0.0.1:3240', ...headers }, signal: AbortSignal.timeout(5000) }); }
async function waitReady(expected = 200) {
  let last; for (let i = 0; i < 60; i++) {
    try { const response = await get('/api/ready'); last = { http: response.status, body: await response.json() }; if (response.status === expected) return last; } catch (error) { last = error.message; }
    await delay(500);
  } throw Error('Unexpected readiness: ' + JSON.stringify(last));
}
let redisStopped = false;
try {
  const inspection = JSON.parse(docker('image', 'inspect', image))[0]; report.imageId = inspection.Id;
  assert.ok(inspection.Config.User && !['0', 'root'].includes(inspection.Config.User));
  assert.ok(!inspection.Config.Env.some(value => /^(NODE_AUTH_TOKEN|GH_TOKEN|GITHUB_TOKEN)=/.test(value)));
  passed('actual image uses non-root runtime and carries no package credential environment');
  const before = schema(); assert.equal(Number(before.tables), 155); report.schemaBefore = before;
  docker('volume', 'create', volume); start();
  const ready = await waitReady(); assert.equal(ready.body.status, 'ready');
  assert.deepEqual(ready.body.checks, { db: 'ok', redis: 'ok', storageConfig: 'ok' }); report.ready = ready;
  const health = await get('/api/health'); assert.equal(health.status, 200); const identity = await health.json();
  assert.ok(JSON.stringify(identity).includes(stage.sourceSha)); assert.ok(JSON.stringify(identity).includes('fw-candidate-2.4.0'));
  assert.equal(typeof identity.uptimeSec, 'number'); report.identity = identity;
  passed('unchanged Dockerfile starts complete standalone with honest identity and real DB/Redis/storage readiness');
  for (const [route, plane] of [['/auth/session', 'customer'], ['/operations/auth/session', 'workforce']]) {
    for (const cookie of ['', '__Host-vx_rp_session=forged-runtime; __Host-karda_ops=forged-runtime']) {
      const response = await get(route, cookie ? { cookie } : {}); assert.equal(response.status, 200);
      const body = await response.json(); assert.equal(body.plane, plane); assert.equal(body.status, 'anonymous'); assert.equal(body.person, null); assert.equal(body.scopeKey, null);
      if (plane === 'workforce') assert.ok(!('workspace' in body));
    }
  }
  for (const route of ['/api/access', '/api/operations/access']) {
    const response = await get(route); assert.equal(response.status, 401, route); report.endpoints.push({ route, http: response.status });
  }
  const customerPage = await get('/knowledge?as=customer'); assert.equal(customerPage.status, 200);
  assert.ok(!/class="[^"\n]*vx-product-shell/.test(await customerPage.text()));
  const workforcePage = await get('/knowledge?as=workforce'); assert.equal(workforcePage.status, 307); assert.match(workforcePage.headers.get('location'), /^\/operations\/gate\?/);
  const operationsPage = await get('/operations'); assert.equal(operationsPage.status, 307); assert.match(operationsPage.headers.get('location'), /^\/operations\/gate\?/);
  passed('both image-mounted planes reject forged sessions and protect knowledge/operations shells');
  const fixtures = resolve(temporary, 'fw-runtime-fixtures'); await mkdir(fixtures, { recursive: true });
  process.env.KARDA_KNOWLEDGE_PYTHON = 'python3';
  const api = await import(pathToFileURL(resolve(stage.stage, 'portals/app/app/kb/processing/source-fixtures.ts')));
  const cases = [
    ['pdf', 'application/pdf', api.syntheticPdf(['Runtime exact evidence']), '7.2.0'],
    ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', api.syntheticNumberedDocx(), 'docx-numbered-stories-v5'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', api.syntheticXlsxRanges(), 'xlsx-cell-ranges-v2'],
    ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', api.syntheticPptxStories(), 'pptx-authored-stories-v3'],
  ];
  report.parsers = [];
  for (const [extension, mime, bytes, version] of cases) {
    const local = resolve(fixtures, 'proof.' + extension), remote = '/tmp/fw-proof.' + extension; await writeFile(local, bytes); docker('cp', local, container + ':' + remote);
    const result = JSON.parse(inImage('/opt/karda-source-python/bin/python', ['-I', '/app/source-tools/normalize-source.py', mime, remote]));
    const binarySha256 = createHash('sha256').update(bytes).digest('hex'); assert.equal(result.binarySha256, binarySha256);
    assert.ok(JSON.stringify(result).includes(version)); assert.ok(JSON.stringify(result).includes(extension === 'pdf' ? 'Runtime exact evidence' : 'Required'));
    report.parsers.push({ extension, binarySha256, version, passed: true });
  }
  passed('actual Alpine Python runtime preserves PDF and authored DOCX/XLSX/PPTX evidence and source hashes');
  const sharpResult = JSON.parse(inImage('node', ['-e', "const {createRequire}=require('node:module');const sharp=createRequire('/app/portals/app/server.js')('sharp');sharp({create:{width:4,height:4,channels:3,background:'#224488'}}).resize(2,2).png().toBuffer().then(async b=>{const m=await sharp(b).metadata();if(m.width!==2||m.height!==2)throw Error('sharp_dimensions');console.log(JSON.stringify({format:m.format,width:m.width,height:m.height}));});"]));
  assert.deepEqual(sharpResult, { format: 'png', width: 2, height: 2 }); report.sharp = sharpResult;
  passed('traced Sharp native module executes inside Alpine image');
  const semantic = JSON.parse(inImage('/opt/java/openjdk/bin/java', ['-jar', '/app/semantic/karda-semantic.jar'], JSON.stringify({ operation: 'validate', data: '<urn:runtime:a> <urn:runtime:p> "proof" .\n', shapes: '' })));
  assert.equal(semantic.engine, 'apache-jena'); assert.equal(semantic.conforms, true); report.semantic = semantic;
  passed('bundled Java and Jena libraries perform actual offline validation inside image');
  const proof = 'Synthetic persistent original - runtime fixture only';
  inImage('node', ['-e', "require('node:fs').writeFileSync('/var/lib/karda/objects/fw-runtime-proof','" + proof + "')"]);
  docker('stop', redisService); redisStopped = true;
  const unavailable = await waitReady(503); assert.equal(unavailable.body.checks.redis, 'fail'); assert.equal((await get('/api/health')).status, 200);
  docker('start', redisService); redisStopped = false; await waitReady();
  passed('Redis outage fails readiness while liveness survives, then readiness recovers');
  docker('stop', container); docker('rm', container); start(); await waitReady();
  assert.equal(inImage('node', ['-e', "process.stdout.write(require('node:fs').readFileSync('/var/lib/karda/objects/fw-runtime-proof','utf8'))"]), proof);
  passed('non-root original storage survives container replacement through the same named volume');
  report.schemaAfter = schema(); assert.deepEqual(report.schemaAfter, before);
  passed('application startup and replacement never migrate or alter the 155-table schema');
  report.passed = true;
} catch (error) { report.error = error.message; throw error; }
finally {
  try { await writeFile(resolve(output, 'container.log'), docker('logs', container)); } catch {}
  try { docker('rm', '--force', container); } catch {}
  if (redisStopped) { try { docker('start', redisService); } catch {} }
  try { docker('volume', 'rm', volume); } catch {}
  await writeFile(resolve(output, 'runtime.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log('Candidate image runtime passed: ' + report.checks.length + ' checks; no published image or production changes.');
