import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';

const endpoint=process.env.KARDA_PROVISION_TEST_DATABASE_URL;
test('PDF parser upgrade retains historical rows and resists full parser migration replay',{skip:!endpoint,timeout:30000},async()=>{
 const url=new URL(endpoint!);assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));assert.equal(url.pathname,'/karda_p3_test');
 const pool=new Pool({connectionString:endpoint,max:1,statement_timeout:10000}),db=await pool.connect();
 const schema='parser_upgrade_'+randomUUID().replaceAll('-','');assert.match(schema,/^parser_upgrade_[a-f0-9]{32}$/);
 const ddl=new URL('../../../../../deploy/database/ddl/',import.meta.url);
 const apply=async(file:string)=>db.query(readFileSync(new URL('incr/'+file,ddl),'utf8').replaceAll('karda_kb.',schema+'.'));
 const history=['0018_document_text_snapshot.sql','0021_docx_table_snapshot.sql','0022_xlsx_source_snapshot.sql','0023_pptx_source_snapshot.sql','0024_docx_stories_snapshot.sql','0025_docx_cell_grid_snapshot.sql','0026_xlsx_cell_ranges_snapshot.sql','0027_pptx_cell_grid_snapshot.sql','0028_pptx_authored_stories_snapshot.sql','0030_docx_numbered_stories_snapshot.sql','0031_document_ocr_draft.sql'];
 const doc=randomUUID();
 const insert=(version:number,parser:string,mime='application/pdf')=>db.query('INSERT INTO '+schema+'.document_text_snapshot(document_id,document_version,content_hash,mime,parser_version,canonical_text,text_hash,locators) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[doc,version,'a'.repeat(64),mime,parser,'Historical exact proof','b'.repeat(64),JSON.stringify([{ordinal:0,page:1,start:0,end:22}])]);
 try{
  await db.query('CREATE SCHEMA '+schema);
  await db.query('CREATE TABLE '+schema+'.document(id uuid PRIMARY KEY); CREATE TABLE '+schema+'.knowledge_base(id uuid PRIMARY KEY)');
  await db.query('INSERT INTO '+schema+'.document VALUES($1)',[doc]);
  await apply(history[0]);await insert(1,'pypdf-6.21.4-v1');
  for(const file of history.slice(1))await apply(file);
  await apply('0065_pdf_parser_snapshot.sql');await insert(2,'pypdf-7.2.0-v1');
  const before=(await db.query('SELECT * FROM '+schema+'.document_text_snapshot ORDER BY document_version')).rows;
  for(const file of [...history,'0065_pdf_parser_snapshot.sql','0065_pdf_parser_snapshot.sql'])await apply(file);
  assert.deepEqual((await db.query('SELECT * FROM '+schema+'.document_text_snapshot ORDER BY document_version')).rows,before);
  await assert.rejects(insert(3,'unrecognized-parser'),/check constraint/);
  await assert.rejects(insert(3,'pypdf-7.2.0-v1','application/vnd.openxmlformats-officedocument.wordprocessingml.document'),/check constraint/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM '+schema+'.document_text_snapshot')).rows[0].n,2);
 }finally{
  await db.query('ROLLBACK');
  await db.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');db.release();await pool.end();
 }
});
