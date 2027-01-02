/** Isolated, same-source packed FW candidate; formal product inputs stay unchanged. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,realpathSync,copyFileSync} from 'node:fs';
import {resolve,relative,isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
assert.equal(process.platform,'linux'); assert.equal(process.env.GITHUB_ACTIONS,'true');
const FW_SHA='5f3511f5cc7bb3344b46d232f2404a7f256e2f11',version='2.4.1',designSystem='18.1.4';
const source=realpathSync(process.cwd()),framework=realpathSync(process.argv[2]),temporary=realpathSync(process.env.RUNNER_TEMP);
const stage=resolve(temporary,'karda-transition-consumer');
assert.ok(relative(temporary,stage)&&!relative(temporary,stage).startsWith('..')&&!isAbsolute(relative(temporary,stage)));
const run=(file,args,cwd=source)=>execFileSync(file,args,{cwd,windowsHide:true,stdio:'inherit'});
const git=(args,cwd=source)=>execFileSync('git',args,{cwd,windowsHide:true,encoding:'utf8'}).trim();
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
assert.equal(git(['rev-parse','HEAD'],framework),FW_SHA);
const sourceSha=git(['rev-parse','HEAD']);
const inputs=['portals/app/package.json','pnpm-lock.yaml','pnpm-workspace.yaml','portals/app/Dockerfile','.dockerignore'].map(file=>({file,sha256:hash(join(source,file))}));
const archives=join(temporary,'karda-transition-archives');mkdirSync(archives,{recursive:true});
for(const directory of ['framework','framework-server'])run('corepack',['pnpm','--config.ignore-scripts=true','pack','--pack-destination',archives],join(framework,'packages',directory));
run('git',['worktree','add','--detach',stage,sourceSha]);
const target=join(stage,'.fw-candidate-packages');mkdirSync(target);
const manifestFile=join(stage,'portals/app/package.json'),manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
assert.equal(manifest.dependencies['@vxture/design-system'],designSystem);
const packages=[];
for(const shortName of ['app-framework','app-framework-server']){
 const name='@vxturestudio/'+shortName,file='vxturestudio-'+shortName+'-'+version+'.tgz';
 assert.equal(manifest.dependencies[name],'2.4.0');
 const sha256=hash(join(archives,file));copyFileSync(join(archives,file),join(target,file));
 manifest.dependencies[name]='file:../../.fw-candidate-packages/'+file;
 packages.push({name,file,version,sha256});
}
writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n');
const workspaceFile=join(stage,'pnpm-workspace.yaml'),workspace=readFileSync(workspaceFile,'utf8');
assert.equal(workspace.split('\noverrides:\n').length,2);
writeFileSync(workspaceFile,workspace.replace('\noverrides:\n','\noverrides:\n'+packages.map(p=>'  "'+p.name+'": "file:./.fw-candidate-packages/'+p.file+'"\n').join('')));
run('corepack',['pnpm','install','--no-frozen-lockfile'],stage);
for(const input of inputs)assert.equal(hash(join(source,input.file)),input.sha256);
assert.equal(hash(join(stage,'portals/app/Dockerfile')),inputs.find(x=>x.file==='portals/app/Dockerfile').sha256);
const fixture=join(stage,'portals/app/app/gate-review-transition');mkdirSync(fixture,{recursive:true});
writeFileSync(join(fixture,'page.tsx'),
 'import Review from "./review";\nexport const dynamic="force-dynamic";\nexport default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){const p=await searchParams;return <Review scenario={p.scenario??"gate"}/>;}\n');
writeFileSync(join(fixture,'review.tsx'),
 '\'use client\';\nimport {ProductGate} from "../access/product-gate";\nimport KnowledgeShell from "../kb/workbench/shell";\nconst context={realm:"customer" as const,principal:"customer:review-user",team:"Review team",space:"review-workspace"};\nexport default function Review({scenario}:{scenario:string}){return scenario==="shell"?<KnowledgeShell context={context} contexts={[context]}><h1 data-review-workspace>Fixture workspace content</h1></KnowledgeShell>:<ProductGate productName="Karda" destination={scenario==="inline"?"/gate-review-transition?scenario=inline":scenario==="private"?"/assets":"/knowledge?as=customer"}/>;}\n');
const receipt={schemaVersion:1,mode:'isolated-packed-candidate-with-explicit-review-route',sourceSha,frameworkSha:FW_SHA,version,designSystem,stage,inputs,packages,candidateLockSha256:hash(join(stage,'pnpm-lock.yaml')),reviewOnlyFiles:['page.tsx','review.tsx'].map(file=>({file:'portals/app/app/gate-review-transition/'+file,sha256:hash(join(fixture,file))})),publishedInputsChanged:false,imagePublished:false,productionChanged:false};
writeFileSync(join(temporary,'transition-stage.json'),JSON.stringify(receipt,null,2)+'\n');
console.log('Same packed App pair staged for real KARDA components. Review route exists only in disposable image.');
