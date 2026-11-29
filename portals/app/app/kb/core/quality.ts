import { CORE_SCHEMA, type ProjectedRevision } from './projection';
import { validateOntology } from '../semantic/projection';
import type { OntologySchema } from '../semantic/contracts';
export interface QualityRow extends ProjectedRevision {
    candidate_state?: string;
    validity?: string | null;
    rights?: string | null;
}
export function qualityReport(rows: QualityRow[], configured?: OntologySchema | null) {
    const schema = configured ?? CORE_SCHEMA;
    validateOntology(schema);
    const active = rows.filter(x => x.candidate_state !== 'rejected'), byRevision = new Map(active.map(x => [x.id, x])), byId = new Map(active.map(x => [x.content_id, x]));
    const issues: {
        contentId: string;
        code: string;
        severity: 'error' | 'warning';
        related?: string[];
    }[] = [];
    const add = (r: QualityRow, code: string, severity: 'error' | 'warning' = 'error', related?: string[]) => issues.push({ contentId: r.content_id, code, severity, ...(related ? { related } : {}) });
    for (const r of active) {
        if (r.candidate_state === 'pending')
            add(r, 'candidate_pending');
        if (r.kind === 'source' && (!r.rights || !['current', 'historical'].includes(r.validity ?? '')))
            add(r, 'source_qualification');
        if (r.source_revision_id) {
            const source = byRevision.get(r.source_revision_id);
            if (!source || source.kind !== 'source')
                add(r, 'source_revision_changed');
            else if (r.start_offset != null && (r.start_offset < 0 || r.end_offset == null || r.end_offset <= r.start_offset || r.end_offset > source.body.length))
                add(r, 'evidence_locator');
        }
        if (r.kind === 'relation') {
            const type = schema.relationTypes.find(t => t.id === r.predicate), s = byId.get(r.subject_id ?? ''), o = byId.get(r.object_id ?? '');
            if (!type)
                add(r, 'unknown_relation_type');
            else if (!s || !o || !type.sourceTypes.includes(s.kind) || !type.targetTypes.includes(o.kind))
                add(r, 'relation_type_mismatch');
        }
    }
    for (const kind of ['entity', 'fact']) {
        const groups = new Map<string, QualityRow[]>();
        for (const r of active.filter(x => x.kind === kind)) {
            const key = r.title.trim().toLocaleLowerCase();
            groups.set(key, [...(groups.get(key) ?? []), r]);
        }
        for (const group of groups.values())
            if (group.length > 1)
                for (const r of group)
                    add(r, kind === 'entity' ? 'same_name_entities' : 'possible_conflict', 'warning', group.filter(x => x !== r).map(x => x.content_id));
    }
    return { schema: { namespace: schema.namespace, schemaId: schema.schemaId, version: schema.version }, canSubmit: !issues.some(x => x.severity === 'error'), issues, counts: { total: active.length, pending: active.filter(x => x.candidate_state === 'pending').length, errors: issues.filter(x => x.severity === 'error').length, warnings: issues.filter(x => x.severity === 'warning').length } };
}
