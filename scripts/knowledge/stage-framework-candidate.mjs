/** Disposable Linux consumer of an exact packed Framework source candidate. Never publishes. */
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,realpathSync} from 'node:fs';
import {resolve,isAbsolute,relative,join,sep} from 'node:path';
import {createHash} from 'node:crypto';

const FW_SHA='8a8da7321df2f161304a6ea4336e4be43bfb7ad0';
const VERSION='2.4.0',DS='18.1.4';
if(process.platform!=='linux'||process.env.GITHUB_ACTIONS!=='true')throw Error('Disposable GitHub Linux runner required');
const source=realpathSync(process.cwd()),framework=realpathSync(process.argv[2]);
const temporary=realpathSync(process.env.RUNNER_TEMP),stage=resolve(process.argv[3]),tarballs=join(temporary,'karda-fw-tarballs');
if(!isAbsolute(stage)||!relative(temporary,stage)||relative(temporary,stage).startsWith('..'+sep)||relative(temporary,stage)==='..'||stage===source||stage===framework)throw Error('Isolated candidate destination required');
const run=(command,args,cwd=source)=>execFileSync(command,args,{cwd,stdio:'inherit',windowsHide:true});
const output=(command,args,cwd=source)=>execFileSync(command,args,{cwd,encoding:'utf8',windowsHide:true}).trim();
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const productSha=output('git',['rev-parse','HEAD']);
if(output('git',['rev-parse','HEAD'],framework)!==FW_SHA)throw Error('Framework source mismatch');
for(const directory of ['framework','framework-server','ai-framework','ai-framework-server']){
 const manifest=JSON.parse(readFileSync(join(framework,'packages',directory,'package.json'),'utf8'));
 if(manifest.version!==VERSION)throw Error('Framework version mismatch');
}
const originalManifest=join(source,'portals/app/package.json'),originalLock=join(source,'pnpm-lock.yaml');
const sourceManifestSha256=sha(originalManifest),sourceLockSha256=sha(originalLock);
mkdirSync(tarballs,{recursive:true});
for(const directory of ['framework','framework-server','ai-framework','ai-framework-server'])run('corepack',['pnpm','pack','--pack-destination',tarballs],join(framework,'packages',directory));
run('git',['worktree','add','--detach',stage,productSha]);
const appManifest=join(stage,'portals/app/package.json'),manifest=JSON.parse(readFileSync(appManifest,'utf8'));
if(manifest.dependencies['@vxture/design-system']!=='18.1.3'||manifest.dependencies['@vxturestudio/app-framework']!=='2.2.3'||manifest.dependencies['@vxturestudio/app-framework-server']!=='2.2.3')throw Error('Unexpected published product baseline');
const allPackages=['app-framework','app-framework-server','ai-framework','ai-framework-server'].map(name=>({name:'@vxturestudio/'+name,file:join(tarballs,'vxturestudio-'+name+'-'+VERSION+'.tgz')}));
const packages=['app-framework','app-framework-server'].map(name=>({name:'@vxturestudio/'+name,file:join(tarballs,'vxturestudio-'+name+'-'+VERSION+'.tgz')}));
manifest.dependencies['@vxture/design-system']=DS;
for(const entry of packages)manifest.dependencies[entry.name]='file:'+entry.file;
writeFileSync(appManifest,JSON.stringify(manifest,null,2)+'\n');
const workspace=join(stage,'pnpm-workspace.yaml');
writeFileSync(workspace,readFileSync(workspace,'utf8').replace('overrides:\n','overrides:\n  "@vxturestudio/app-framework": '+JSON.stringify('file:'+packages[0].file)+'\n'));
run('corepack',['pnpm','install','--no-frozen-lockfile'],stage);
for(const entry of packages){
 const installed=JSON.parse(readFileSync(join(stage,'portals/app/node_modules',entry.name,'package.json'),'utf8'));
 if(installed.version!==VERSION)throw Error('Installed candidate mismatch');
}
if(sha(originalManifest)!==sourceManifestSha256||sha(originalLock)!==sourceLockSha256)throw Error('Published product inputs changed');
writeFileSync(join(temporary,'karda-fw-candidate.json'),JSON.stringify({schemaVersion:1,mode:'isolated-source-candidate-not-registry-acceptance',frameworkSha:FW_SHA,productSha,version:VERSION,designSystem:DS,sourceManifestSha256,sourceLockSha256,candidateLockSha256:sha(join(stage,'pnpm-lock.yaml')),tarballs:packages.map(p=>({name:p.name,sha256:sha(p.file)}))},null,2)+'\n');
const expected={"@vxturestudio/app-framework":"1e53d86ec515098f9ad3717430b0d2694951e9b4af28dc0154ad0774d0c08f5a","@vxturestudio/app-framework-server":"35c953481b35d6a1c344b89af3524e17c4e0d1dd92195db7c85a57197ebcc079","@vxturestudio/ai-framework":"845b2babf52d68111f0025da244dc750759e7c9d49c21f1197adee1eee32fd22","@vxturestudio/ai-framework-server":"40854df25d0262637bf9b96adc3c27335c411a55d74d4330e0bbbf1b7790da13"};
for(const entry of allPackages)if(sha(entry.file)!==expected[entry.name])throw Error('Archive differs from current vxtpl acceptance: '+entry.name);
const packed=allPackages.map(p=>({name:p.name,version:VERSION,sha256:sha(p.file)}));
writeFileSync(join(temporary,'fw-runtime-stage.json'),JSON.stringify({schemaVersion:1,mode:'isolated-latest-source-candidate-not-registry-adoption',sourceSha:productSha,frameworkSha:FW_SHA,version:VERSION,designSystem:DS,stage,candidateLockSha256:sha(join(stage,'pnpm-lock.yaml')),sourceManifestSha256,sourceLockSha256,packages:packed,publishedInputsChanged:false,productionChanged:false},null,2)+'\n');
console.log('Isolated packed Framework candidate installed; published product inputs unchanged.');
