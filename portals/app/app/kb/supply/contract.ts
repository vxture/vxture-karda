import { fingerprint, text, uuid, integer } from '../core/contract';
export const ACTIONS = ['discover', 'search', 'fact', 'evidence', 'graph', 'context', 'original', 'export', 'feedback', 'trace'] as const;
export type SupplyAction = typeof ACTIONS[number];
export interface Consumer {
    principal: string;
    product: string;
    tenant: string | null;
    workspace: string | null;
    mode: 'customer' | 'workforce' | 'obo' | 'service';
    stamp: string;
    home: string;
    manage?: boolean;
    privateActor?: import('../core/contract').Actor;
}
export interface ConsumerActor {
    resolve(): Promise<Consumer>;
}
export const consumerKey = (c: Consumer) => fingerprint({ principal: c.principal, product: c.product, tenant: c.tenant, workspace: c.workspace, mode: c.mode });
export interface Ref {
    kind: 'kb' | 'bundle';
    id: string;
    mode: 'fixed' | 'follow';
    version: string | null;
    visibility: 'public' | 'private';
}
export interface BundleConfig {
    name: string;
    description: string;
    audience: 'private' | 'platform_all';
    refs: Ref[];
    actions: SupplyAction[];
    topK: number;
    contextBytes: number;
    purpose: string;
}
export function bundleConfig(value: unknown): BundleConfig {
    const c = value as any;
    if (!c || typeof c !== 'object' || Array.isArray(c) || !Array.isArray(c.refs) || !c.refs.length || c.refs.length > 20 || !Array.isArray(c.actions) || !c.actions.length || c.actions.some((a: unknown) => !ACTIONS.includes(a as SupplyAction)) || !['private', 'platform_all'].includes(c.audience))
        throw Error('supply_invalid_config');
    const refs = c.refs.map((r: any): Ref => {
        if (!['kb', 'bundle'].includes(r.kind) || !['fixed', 'follow'].includes(r.mode) || !['private', 'public'].includes(r.visibility))
            throw Error('supply_invalid_ref');
        if (c.audience === 'platform_all' && r.visibility !== 'public')
            throw Error('supply_private_composition');
        return { kind: r.kind, id: uuid(r.id), mode: r.mode, version: r.mode === 'fixed' ? uuid(r.version) : null, visibility: r.visibility };
    });
    if (new Set(refs.map((r: Ref) => r.kind + ':' + r.id)).size !== refs.length)
        throw Error('supply_duplicate_ref');
    const topK = integer(c.topK), contextBytes = integer(c.contextBytes);
    if (topK < 1 || topK > 100 || contextBytes < 4096 || contextBytes > 262144)
        throw Error('supply_budget');
    return { name: text(c.name, 255), description: typeof c.description === 'string' ? c.description.slice(0, 2000) : '', audience: c.audience, refs, actions: [...new Set(c.actions)] as SupplyAction[], topK, contextBytes, purpose: text(c.purpose, 1000) };
}
export interface Invocation {
    requestId: string;
    action: SupplyAction;
    refs: Ref[];
    bundleId?: string;
    query: string;
    topK: number;
    contentId?: string;
    sourceId?: string;
    kbId?: string;
    releaseId?: string;
    expectedManifest?: string;
    fields: string[];
}
export function invocation(value: unknown): Invocation {
    const c = value as any;
    if (!c || typeof c !== 'object' || Array.isArray(c) || Object.keys(c).some(k => !['requestId', 'action', 'refs', 'bundleId', 'query', 'topK', 'contentId', 'sourceId', 'kbId', 'releaseId', 'expectedManifest', 'fields'].includes(k)) || !ACTIONS.includes(c.action))
        throw Error('supply_invalid_input');
    let refs: Ref[] = [];
    if (c.refs !== undefined) {
        refs = bundleConfig({ name: 'request', purpose: 'request', audience: 'private', refs: c.refs, actions: [c.action], topK: 10, contextBytes: 262144 }).refs;
    }
    const topK = c.topK === undefined ? 20 : integer(c.topK);
    if (topK < 1 || topK > 100)
        throw Error('supply_budget');
    const fields = c.fields ?? [];
    if (!Array.isArray(fields) || fields.some((f: unknown) => !['body', 'title', 'sourceLink', 'original', 'export', 'excerpt', 'fullText'].includes(String(f))))
        throw Error('supply_invalid_fields');
    if (c.expectedManifest !== undefined && !/^[a-f0-9]{64}$/.test(c.expectedManifest))
        throw Error('supply_invalid_manifest');
    return { requestId: uuid(c.requestId), action: c.action, refs, ...(c.bundleId ? { bundleId: uuid(c.bundleId) } : {}), query: typeof c.query === 'string' ? c.query.trim().slice(0, 500) : '', topK, ...Object.fromEntries(['contentId', 'sourceId', 'kbId', 'releaseId'].filter(k => c[k] !== undefined).map(k => [k, uuid(c[k])])), ...(c.expectedManifest ? { expectedManifest: c.expectedManifest } : {}), fields };
}
export function failure(e: unknown) { const aliases: Record<string, string> = { operations_unauthenticated: 'supply_unauthenticated', operations_forbidden: 'supply_scope_denied', operations_not_associated: 'supply_scope_denied', operations_authority_changed: 'supply_authorization_changed', operations_authority_stale: 'supply_authorization_changed' }; const message = e instanceof Error ? e.message : ''; const code = aliases[message] ?? (/^supply_[a-z_]+$/.test(message) ? message : 'supply_unavailable'); return { code, status: /unauthenticated/.test(code) ? 401 : /denied|scope|private_composition/.test(code) ? 403 : /not_found/.test(code) ? 404 : /changed|conflict|replay/.test(code) ? 409 : /invalid|budget|duplicate|cycle|depth/.test(code) ? 400 : 503 }; }
