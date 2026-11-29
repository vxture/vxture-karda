import { fingerprint, stableId } from './contract';
import { executeJena } from '../semantic/jena-runtime';
import { projectRdf, type RdfProjection } from '../semantic/rdf-projection';
import { validateOntology } from '../semantic/projection';
import type { GraphProjection, OntologySchema } from '../semantic/contracts';
export interface ProjectedRevision {
    id: string;
    content_id: string;
    kind: string;
    title: string;
    body: string;
    source_revision_id: string | null;
    start_offset?: number | null;
    end_offset?: number | null;
    subject_id: string | null;
    object_id: string | null;
    predicate: string | null;
}
export const CORE_SCHEMA: OntologySchema = { namespace: 'karda', schemaId: 'knowledge', version: '1', entityTypes: ['source', 'document', 'fact', 'evidence', 'entity'], relationTypes: ['evidence', 'mentions', 'requires', 'supports', 'contradicts', 'part_of', 'related_to'].map(id => ({ id, sourceTypes: ['source', 'document', 'fact', 'evidence', 'entity'], targetTypes: ['source', 'document', 'fact', 'evidence', 'entity'] })) };
export function buildProjection(kb: string, rows: ProjectedRevision[], configured?: OntologySchema | null) {
    if (rows.length > 3000)
        throw Error('core_projection_budget');
    const schema = configured ?? CORE_SCHEMA;
    validateOntology(schema);
    const ids = new Set(rows.map(x => x.content_id)), byRevision = new Map(rows.map(x => [x.id, x]));
    const nodes = rows.filter(x => x.kind !== 'relation').map(x => ({ id: x.content_id, label: x.title, kind: x.kind, revisionId: x.id }));
    const edges = rows.flatMap(x => { if (x.kind === 'relation')
        return x.subject_id && x.object_id && ids.has(x.subject_id) && ids.has(x.object_id) ? [{ id: x.content_id, source: x.subject_id, target: x.object_id, label: x.predicate ?? 'related_to', assertion: x.id }] : []; const source = x.source_revision_id ? byRevision.get(x.source_revision_id) : null; return source ? [{ id: stableId('evidence:' + x.content_id), source: x.content_id, target: source.content_id, label: 'evidence', assertion: x.id }] : []; });
    const supported = rows.filter(x => x.source_revision_id && byRevision.has(x.source_revision_id));
    const graph: GraphProjection = { schema, nodes: nodes.map(n => ({ id: n.id, kbId: kb, type: n.kind, label: n.label })), edges: edges.map(e => ({ id: e.id, kbId: kb, schema, type: e.label, sourceId: e.source, targetId: e.target, assertionIds: [e.assertion], origin: 'asserted' })), assertions: supported.map(x => ({ id: x.id, kbId: kb, contentState: 'indexed', verificationState: 'verified', verificationExpiresAt: null, supersededById: null, validFrom: null, validUntil: null, evidenceIds: [x.id] })), evidence: supported.map(x => ({ id: x.id, kbId: kb, documentId: byRevision.get(x.source_revision_id!)!.content_id, documentVersion: 1, stance: 'supports', start: x.start_offset ?? 0, end: x.end_offset ?? byRevision.get(x.source_revision_id!)!.body.length })), truncated: false };
    const rdf = projectRdf(graph, schema, true);
    return { graph: { nodes, edges: edges.map(({ assertion, ...edge }) => edge) }, search: rows.map(r => ({ id: r.content_id, revisionId: r.id, kind: r.kind, title: r.title, body: r.body, sourceRevision: r.source_revision_id, start: r.start_offset, end: r.end_offset })), rdf, schema };
}
export async function validateProjection(rdf: RdfProjection) { const result = await executeJena(rdf); if (!result.conforms || result.issuesTruncated)
    throw Error('core_projection_invalid'); return { engine: result.engine, version: result.version }; }
