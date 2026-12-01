import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFastPath } from '../processing/ir';
import { nativeCandidates } from './native-candidates';

test('native legal candidates retain list conditions, exceptions and inline article references with exact offsets', () => {
    const text = '2020公布文本，现行性待核。\n\n第四百九十七条　有下列情形之一的，该格式条款无效：\n\n（一）具有本法第五百零六条规定的无效情形；\n\n（二）排除对方主要权利。\n\n第五百一十条　约定不明确的，可以协议补充；不能达成补充协议的，按照交易习惯确定。\n\n第五章　合同的保全';
    const result = nativeCandidates(text, parseFastPath(text));
    assert.equal(result.grouped, true);
    assert.equal(result.elements.length, 3);
    assert.match(result.elements[1].text, /第五百零六条/);
    assert.match(result.elements[1].text, /（二）排除/);
    assert.match(result.elements[2].text, /不能达成补充协议/);
    assert.doesNotMatch(result.elements[2].text, /第五章/);
    for (const e of result.elements) assert.equal(text.slice(e.range.start, e.range.end), e.text);
});

test('ordinary text, a single incidental article reference and structured tables retain their original elements', () => {
    for (const text of ['Ordinary paragraph.\n\nKeep this evidence.', '提示：依据第五百一十条处理。\n\n第一条　仅一个条号。', '| Name | Value |\n|---|---|\n| A | B |']) {
        const ir = parseFastPath(text);
        const result = nativeCandidates(text, ir);
        assert.equal(result.grouped, false);
        assert.deepEqual(result.elements, ir.elements.filter(e => e.type !== 'heading'));
    }
});
