/** Re-fetch actual published DS/FW archives without exporting private package contents. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
assert.equal(process.platform, 'linux'); assert.equal(process.env.GITHUB_ACTIONS, 'true');
const directory = resolve(process.env.RUNNER_TEMP, 'ds-fw-registry-refresh'); mkdirSync(directory, { recursive: true });
const output = resolve(process.env.RUNNER_TEMP, 'ds-fw-refresh-receipts'); mkdirSync(output, { recursive: true });
const packages = [['@vxture/design-system', '18.1.3'], ['@vxture/design-ui', '15.1.0'], ['@vxture/design-tokens', '6.1.0'], ...['app-framework', 'app-framework-server', 'ai-framework', 'ai-framework-server'].map(name => ['@vxturestudio/' + name, '2.2.3'])];
const records = [];
const npm = args => execFileSync('npm', args, { cwd: directory, encoding: 'utf8', windowsHide: true, timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
for (const [name, version] of packages) {
  const tags = JSON.parse(npm(['view', name, 'dist-tags', '--json', '--registry', 'https://npm.pkg.github.com']));
  assert.equal(tags.latest, version, 'Registry latest changed; re-evaluate the version cohort');
  const dist = JSON.parse(npm(['view', name + '@' + version, 'dist', '--json', '--registry', 'https://npm.pkg.github.com']));
  const packed = JSON.parse(npm(['pack', name + '@' + version, '--ignore-scripts', '--json', '--registry', 'https://npm.pkg.github.com']))[0];
  const archive = resolve(directory, packed.filename), bytes = readFileSync(archive);
  assert.equal('sha512-' + createHash('sha512').update(bytes).digest('base64'), dist.integrity);
  assert.equal(createHash('sha1').update(bytes).digest('hex'), dist.shasum);
  const entries = execFileSync('tar', ['-tf', archive], { encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.ok(entries.every(file => file.startsWith('package/') && !file.split('/').includes('..')));
  const manifest = JSON.parse(execFileSync('tar', ['-xOf', archive, 'package/package.json'], { encoding: 'utf8' }));
  assert.equal(manifest.name, name); assert.equal(manifest.version, version);
  const files = entries.filter(file => !file.endsWith('/')).sort().map(file => ({ file: file.slice(8), sha256: createHash('sha256').update(execFileSync('tar', ['-xOf', archive, file], { maxBuffer: 12 * 1024 * 1024 })).digest('hex') }));
  records.push({ name, version, tags, file: packed.filename, sha256: createHash('sha256').update(bytes).digest('hex'), integrity: dist.integrity, shasum: dist.shasum, bytes: bytes.length, manifest: { name, version, dependencies: manifest.dependencies, peerDependencies: manifest.peerDependencies }, files });
  console.log('Verified fresh registry archive: ' + name + '@' + version);
}
const report = { schemaVersion: 1, passed: true, checkedAt: new Date().toISOString(), validationHostSha: process.env.GITHUB_SHA, sourcePins: { design: '8bf316894986206ab4bd14972a76664f7b378038', framework: 'ba1747ebebb98fdc70bf4ded88af354d0aac30cf' }, packageArchivesUploaded: false, sourceCodeUploaded: false, visualAcceptance: 'rejected-owner-review', packages: records };
writeFileSync(resolve(output, 'registry-refresh.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Seven actual registry archives and per-file hashes verified. Receipts only; no private archives uploaded.');
