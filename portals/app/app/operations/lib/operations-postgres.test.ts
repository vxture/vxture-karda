/** Retired independent writes are rejected; historical public data remains intact. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {execute,processJob} from './store';
import {testAuthority,seedTestGrants} from './test-authority';
import {closeOperationsPool} from './access';
const endpoint=process.env.KARDA_PROVISION_TEST_DATABASE_URL;
test('T1 cutover: old public commands cannot create a second knowledge core',{skip:!endpoint},async()=>{const url=new URL(endpoint!);assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));assert.equal(url.pathname,'/karda_p3_test');const admin=new Pool({connectionString:url.toString()});url.username='karda_svc';const saved=process.env.DATABASE_URL;process.env.DATABASE_URL=url.toString();const sub='opr_'+randomUUID(),id=randomUUID();try{await admin.query("INSERT INTO karda_kb.ops_member(sub,roles) VALUES($1,'[]')",[sub]);await seedTestGrants(sub,['editor']);await assert.rejects(testAuthority(sub,()=>execute(sub,{action:'create',id,title:'Forbidden old backend',note:'T1 cutover'})),/core_migration_required/);assert.equal((await admin.query('SELECT id FROM karda_kb.public_library WHERE id=$1',[id])).rowCount,0);await assert.rejects(testAuthority(sub,()=>processJob(sub,randomUUID())),/core_migration_required/);}finally{await closeOperationsPool();if(saved===undefined)delete process.env.DATABASE_URL;else process.env.DATABASE_URL=saved;await admin.query('DELETE FROM karda_kb.ops_role_assignment WHERE sub=$1',[sub]);await admin.query('DELETE FROM karda_kb.ops_platform_member WHERE sub=$1',[sub]);await admin.query('DELETE FROM karda_kb.ops_member WHERE sub=$1',[sub]);await admin.end();}});
