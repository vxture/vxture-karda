import type { DocumentIR } from '../processing/ir';

/** Preserve an article's lead sentence, subparagraphs and exceptions together. */
export function nativeCandidates(text: string, ir: DocumentIR) {
    const heads = [...text.matchAll(/^[\t \u3000]*第[一二三四五六七八九十百千万零〇0-9]+条[\t \u3000]+/gm)];
    const ordinary = ir.elements.filter(e => e.type !== 'heading');
    if (heads.length < 2) return { elements: ordinary, grouped: false };
    const prefix = ordinary.filter(e => e.range.end <= heads[0].index!);
    const articles = heads.map((head, index) => {
        const from = head.index!, to = heads[index + 1]?.index ?? text.length;
        const section = text.slice(from, to);
        const boundary = section.search(/^第[一二三四五六七八九十百千万零〇0-9]+[章节编][\t \u3000]+/m);
        const raw = boundary < 0 ? section : section.slice(0, boundary);
        const start = from + raw.length - raw.trimStart().length;
        const end = from + raw.trimEnd().length;
        return { type: 'paragraph' as const, text: text.slice(start, end), range: { start, end } };
    });
    return { elements: [...prefix, ...articles], grouped: true };
}
