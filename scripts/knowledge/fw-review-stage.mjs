/** Exact-source, unpacked-product acceptance staging. GitHub Linux fixtures only. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, realpath, copyFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const FW_SHA = '6deb36d1f5b39c663ea94e2b341e584ef2e31ca6';
const PRODUCT_SHA = '2eac7c321b98266171d1f7a23ffab810e8e3fc3d';
const VERSION = '2.4.1', DS = '18.1.4';
assert.equal(process.platform, 'linux');
assert.equal(process.env.GITHUB_ACTIONS, 'true');
const framework = await realpath(process.cwd());
const workspace = await realpath(process.env.GITHUB_WORKSPACE);
const temporary = await realpath(process.env.RUNNER_TEMP);
const product = await realpath(resolve(workspace, 'temp/vxtpl-review-source'));
const stage = resolve(temporary, 'vxtpl-fw-review');
assert.ok(relative(temporary, stage) && !relative(temporary, stage).startsWith('..') && !isAbsolute(relative(temporary, stage)));
const run = (file, args, cwd = framework, extra = {}) => execFileSync(file, args, { cwd, windowsHide: true, stdio: 'inherit', env: { ...process.env, ...extra } });
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.equal(git(['rev-parse', 'HEAD'], framework), FW_SHA);
assert.equal(git(['rev-parse', 'HEAD'], product), PRODUCT_SHA);
assert.equal(git(['status', '--porcelain'], framework), '');
assert.equal(git(['status', '--porcelain'], product), '');
const { getConsumer } = await import(pathToFileURL(resolve(framework, 'scripts/pf01/helpers.mjs')));
const { releaseSourceDigest } = await import(pathToFileURL(resolve(framework, 'scripts/release/evidence.mjs')));
const packed = await getConsumer();
const tarballs = resolve(temporary, 'fw-review-tarballs');
await mkdir(tarballs, { recursive: true });
const artifacts = [...packed.artifacts];
for (const directory of ['ai-framework', 'ai-framework-server']) {
  run('corepack', ['pnpm', '--config.ignore-scripts=true', 'pack', '--pack-destination', tarballs], resolve(framework, 'packages', directory));
  const file = resolve(tarballs, 'vxturestudio-' + directory + '-' + VERSION + '.tgz');
  artifacts.push({ name: '@vxturestudio/' + directory, path: file, sha256: hash(await readFile(file)) });
}
assert.equal(artifacts.length, 4);
for (const artifact of artifacts) {
  const manifest = JSON.parse(execFileSync('tar', ['-xOf', artifact.path, 'package/package.json'], { encoding: 'utf8', windowsHide: true }));
  assert.equal(manifest.name, artifact.name);
  assert.equal(manifest.version, VERSION);
  assert.equal(manifest.private, false);
  assert.equal(hash(await readFile(artifact.path)), artifact.sha256);
  assert.ok(!JSON.stringify(manifest).includes('workspace:'));
}
const dependencies = JSON.parse(await readFile(resolve(framework, 'package.json'), 'utf8')).devDependencies;
const tools = ['@types/node', '@types/react', '@types/react-dom', 'typescript', 'esbuild', 'jose', 'next', 'react', 'react-dom', '@vxture/design-system', '@phosphor-icons/react', 'next-themes'];
const consumer = await mkdtemp(resolve(framework, 'output/pf01/review-consumer-'));
const localArchives = Object.fromEntries(artifacts.map(item => [item.name, 'file:' + item.path]));
const workspaceManifest = JSON.parse(await readFile(resolve(framework, 'package.json'), 'utf8'));
await writeFile(resolve(consumer, 'package.json'), JSON.stringify({ private: true, type: 'module', packageManager: 'pnpm@10.30.3', dependencies: { ...Object.fromEntries(tools.map(name => [name, dependencies[name]])), ...localArchives }, pnpm: { overrides: { ...workspaceManifest.pnpm.overrides, ...localArchives } } }, null, 2) + '\n');
await writeFile(resolve(consumer, '.npmrc'), 'registry=https://registry.npmjs.org/\nauto-install-peers=false\n@vxture:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=' + '$' + '{NODE_AUTH_TOKEN}\n');
run('corepack', ['pnpm', 'install', '--ignore-workspace', '--prefer-offline', '--ignore-scripts', '--lockfile=false'], consumer);
// The real vxtpl verifier predates this transitive product dependency. Seed its unchanged source.
// No framework alias, behavior replacement or product-source patch is applied.
const dependencyFile = 'portals/app/app/auth/lib/session-cookie-name.ts';
const dependencyTarget = resolve(consumer, 'vt02-product', dependencyFile);
await mkdir(resolve(dependencyTarget, '..'), { recursive: true });
await copyFile(resolve(product, dependencyFile), dependencyTarget);
const supplementalProductInputs = [{ file: dependencyFile, sha256: hash(await readFile(resolve(product, dependencyFile))), copiedUnchanged: true, reason: 'current product transitive dependency omitted by original verifier copy list' }];
run('git', ['worktree', 'add', '--detach', stage, PRODUCT_SHA], product);
const inputFiles = ['package.json', 'portals/app/package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'];
const inputs = await Promise.all(inputFiles.map(async file => ({ file, sha256: hash(await readFile(resolve(product, file))) })));
const appFile = resolve(stage, 'portals/app/package.json');
const app = JSON.parse(await readFile(appFile, 'utf8'));
assert.equal(app.dependencies['@vxture/design-system'], '18.1.3', 'Unexpected original vxtpl DS baseline');
app.dependencies['@vxture/design-system'] = DS;
const local = Object.fromEntries(artifacts.map(item => [item.name, 'file:' + item.path]));
for (const [name, dependency] of Object.entries(local)) {
  assert.equal(app.dependencies[name], '2.2.2', 'Unexpected reviewed vxtpl baseline: ' + name);
  app.dependencies[name] = dependency;
}
await writeFile(appFile, JSON.stringify(app, null, 2) + '\n');
const packageFile = resolve(stage, 'package.json');
const manifest = JSON.parse(await readFile(packageFile, 'utf8'));
manifest.pnpm.overrides = { ...manifest.pnpm.overrides, ...local };
await writeFile(packageFile, JSON.stringify(manifest, null, 2) + '\n');
run('corepack', ['pnpm', 'install', '--no-frozen-lockfile'], stage);
for (const artifact of artifacts) {
  const installed = JSON.parse(await readFile(resolve(stage, 'portals/app/node_modules', artifact.name, 'package.json'), 'utf8'));
  assert.equal(installed.version, VERSION);
  const archiveManifest = execFileSync('tar', ['-xOf', artifact.path, 'package/package.json'], { windowsHide: true });
  assert.deepEqual(await readFile(resolve(stage, 'portals/app/node_modules', artifact.name, 'package.json')), archiveManifest);
}
for (const input of inputs) assert.equal(hash(await readFile(resolve(product, input.file))), input.sha256);
assert.equal(git(['status', '--porcelain'], product), '');
const report = { schemaVersion: 1, scope: 'installed-unpublished-stable-candidate-not-registry-adoption', frameworkSha: FW_SHA, frameworkSourceDigest: await releaseSourceDigest(framework), productRepository: 'vxture/vx-agent-vxtpl', productSha: PRODUCT_SHA, validationHostSha: git(['rev-parse', 'HEAD'], workspace), version: VERSION, designSystem: DS, consumer, stage, inputs, supplementalProductInputs, candidateLockSha256: hash(await readFile(resolve(stage, 'pnpm-lock.yaml'))), artifacts, officialProductInputsUnchanged: true, realPlatformAcceptance: 'not-run', userVisualAcceptance: 'pending', figmaParity: 'pending-review' };
await writeFile(resolve(temporary, 'fw-review-stage.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Four exact 2.4.1 archives installed in independent consumer and disposable real-vxtpl worktree.');
