/** Actual vxtpl verifier assertions with a real Redis fixture for the stable candidate. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, unlink, realpath, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
assert.equal(process.platform, 'linux'); assert.equal(process.env.GITHUB_ACTIONS, 'true');
const temporary = await realpath(process.env.RUNNER_TEMP);
const stage = JSON.parse(await readFile(resolve(temporary, 'fw-review-stage.json'), 'utf8'));
assert.equal(stage.productSha, '2eac7c321b98266171d1f7a23ffab810e8e3fc3d');
const product = await realpath(stage.stage);
const directory = resolve(product, 'scripts/framework-migration');
const verifier = await readFile(resolve(directory, 'verify-vt02.mjs'), 'utf8');
const session = await readFile(resolve(directory, 'vt02-session-case.mjs'), 'utf8');
const start = session.indexOf('  const redis = { async eval(script, keys, args) {');
const end = session.indexOf('  const apps = api.mountRegisteredProductPlanes', start);
assert.ok(start >= 0 && end > start, 'Recognized stale in-memory Redis fixture required');
// Preserve every product check and every signed-session assertion; replace only the
// fake port that matches the old literal Lua TTL with an isolated real Redis port.
const stableSession = session.slice(0, start) + '  const redis = globalThis.__FW_VXTPL_REVIEW_REDIS__;\n' + session.slice(end);
assert.ok(verifier.includes('./vt02-session-case.mjs'));
const stableVerifier = verifier.replace('./vt02-session-case.mjs', './fw-stable-session.generated.mjs');
const generatedSession = resolve(directory, 'fw-stable-session.generated.mjs');
const generatedVerifier = resolve(directory, 'fw-stable-verifier.generated.mjs');
const output = resolve(temporary, 'fw-review-output/vxtpl-app'); await mkdir(output, { recursive: true });
const fromProduct = createRequire(resolve(product, 'portals/app/package.json'));
const Redis = fromProduct('ioredis');
const redis = new Redis('redis://127.0.0.1:6379/15', { maxRetriesPerRequest: 1 });
const digest = text => createHash('sha256').update(text).digest('hex');
const fixture = { schemaVersion: 1, passed: false, productSha: stage.productSha, frameworkSha: stage.frameworkSha, frameworkSourceDigest: stage.frameworkSourceDigest, scope: 'same-real-product-checks-and-assertions-real-disposable-redis-port', verifierSha256: digest(verifier), originalSessionCaseSha256: digest(session), generatedVerifierSha256: digest(stableVerifier), generatedSessionCaseSha256: digest(stableSession), productSourceModified: false, originalCheckerModified: false, originalAssertionsModified: false, redisFixture: 'dedicated-loopback-service-database-15', generatedFilesRetained: false };
try {
  assert.equal(await redis.ping(), 'PONG');
  globalThis.__FW_VXTPL_REVIEW_REDIS__ = { eval: (script, keys, args) => redis.eval(script, keys.length, ...keys, ...args) };
  process.env.FW_INSTALLED_CONSUMER = stage.consumer;
  process.env.VT02_OUTPUT = output;
  await writeFile(generatedSession, stableSession); await writeFile(generatedVerifier, stableVerifier);
  await import(pathToFileURL(generatedVerifier));
  fixture.passed = true;
} catch (error) { fixture.error = error.message; throw error; }
finally {
  await Promise.allSettled([unlink(generatedSession), unlink(generatedVerifier)]);
  delete globalThis.__FW_VXTPL_REVIEW_REDIS__;
  await redis.quit();
  await writeFile(resolve(output, 'fixture.json'), JSON.stringify(fixture, null, 2) + '\n');
}
