/** Allowlisted review artifacts only. Never exports package archives or browser/server bundles. */
import { readFile, readdir, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
const framework = process.cwd(), temporary = process.env.RUNNER_TEMP;
const output = resolve(temporary, 'fw-review-output'); await mkdir(output, { recursive: true });
const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (sourceSha !== 'ba1747ebebb98fdc70bf4ded88af354d0aac30cf') throw Error('Unexpected source');
const { releaseSourceDigest } = await import(pathToFileURL(resolve(framework, 'scripts/release/evidence.mjs')));
const artifacts = [];
async function collect(directory) {
  let entries; try { entries = await readdir(resolve(framework, directory), { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))) {
    if (!entry.isFile() || !/\.(json|png)$/.test(entry.name)) continue;
    const file = resolve(framework, directory, entry.name);
    const destination = resolve(output, 'framework', directory, entry.name);
    await mkdir(resolve(destination, '..'), { recursive: true }); await copyFile(file, destination);
    artifacts.push({ path: relative(output, destination), sha256: createHash('sha256').update(await readFile(file)).digest('hex') });
  }
}
for (const directory of ['output/pf01', 'output/pf01/gates', 'output/pf05', 'output/pf06', 'output/showcase']) await collect(directory);
let stage;
try { stage = JSON.parse(await readFile(resolve(temporary, 'fw-review-stage.json'), 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (stage) await copyFile(resolve(temporary, 'fw-review-stage.json'), resolve(output, 'stage.json'));
await writeFile(resolve(output, 'review-index.json'), JSON.stringify({ schemaVersion: 1, sourceSha, sourceDigest: await releaseSourceDigest(framework), checkJob: process.env.GITHUB_JOB, validationHostSha: process.env.GITHUB_SHA, workflowRun: process.env.GITHUB_RUN_ID, priorStepsStatus: process.env.FW_REVIEW_STATUS, collectedAt: new Date().toISOString(), artifacts, packageArchivesUploaded: false, userVisualAcceptance: 'pending', figmaParity: 'pending-human-review', releaseRequest: false }, null, 2) + '\n');
console.log('Collected ' + artifacts.length + ' allowlisted review receipts/images. No package archives exported.');
