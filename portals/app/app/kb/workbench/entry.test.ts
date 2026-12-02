import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=join(process.cwd(),'app');
test('operations and tenant old knowledge entries only redirect; canonical page is the only workspace composition',()=>{for(const p of ['operations/knowledge/page.tsx','(portal)/knowledge-core/page.tsx','(portal)/channels/context/page.tsx','knowledge-service-center/page.tsx']){const s=readFileSync(join(root,p),'utf8');assert.match(s,/legacyKnowledgeTarget/);assert.doesNotMatch(s,/KnowledgeWorkspace|SupplyPanel|ManagementFrame|ServiceCenter/);}const canonical=readFileSync(join(root,'knowledge/[[...path]]/page.tsx'),'utf8');assert.match(canonical,/KnowledgeShell/);assert.match(canonical,/context.stamp/);assert.equal(existsSync(join(root,'(portal)/channels/services/service-center.tsx')),false);assert.equal(existsSync(join(root,'kb/supply/frame.tsx')),false);});

test('root tenant entry leaves the retired dashboard and workforce header reuses the operations marker',()=>{const page=readFileSync(join(root,'(portal)/page.tsx'),'utf8');assert.match(page,/redirect\('\/knowledge\?as=customer'\)/);assert.equal(existsSync(join(root,'(portal)/home-client.tsx')),false);const shell=readFileSync(join(root,'kb/workbench/shell.tsx'),'utf8');assert.match(shell,/context.realm==='workforce'&&<OperaTag/);assert.match(readFileSync(join(root,'operations/operations-shell.tsx'),'utf8'),/<OperaTag/);});
