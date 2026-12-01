import test from 'node:test';
import assert from 'node:assert/strict';
import {supplyRequest} from '../mcp/supply-request';
test('MCP channel Bearer cannot substitute for formal signed caller Bearer',()=>{const r=new Request('https://karda.invalid/api/mcp',{method:'POST',headers:{authorization:'Bearer channel-only'}});assert.throws(()=>supplyRequest(r),/unauthenticated/);});
test('MCP keeps channel secret out of formal caller verification without trusting body identity',()=>{const r=new Request('https://karda.invalid/api/mcp',{method:'POST',headers:{authorization:'Bearer channel-only','x-karda-caller-authorization':'Bearer signed-caller'}});const c=supplyRequest(r);assert.equal(c.headers.get('authorization'),'Bearer signed-caller');assert.equal(c.headers.has('x-karda-caller-authorization'),false);assert.equal(r.headers.get('authorization'),'Bearer channel-only');});
