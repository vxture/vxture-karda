/** Typed business configuration. No credentials, entitlement or knowledge grants. */
import { fingerprint } from '../core/contract';
export const LEVELS = ['operations', 'product_default', 'product_force', 'tenant', 'library', 'personal'] as const;
export type Level = typeof LEVELS[number];
type Definition = {
    label: string;
    type: 'number' | 'boolean' | 'enum' | 'set' | 'string';
    default: any;
    min?: number;
    max?: number;
    options?: string[];
    levels: Level[];
    merge: 'replace' | 'min' | 'max' | 'and' | 'intersection';
    consumer: string;
    timing: 'next_execution' | 'current_fence' | 'display';
};
const standard: Level[] = ['product_default', 'product_force', 'tenant', 'library'];
export const REGISTRY: Record<string, Definition> = {
    'operations.displayName': { label: "\u8FD0\u8425\u663E\u793A\u540D\u79F0", type: 'string', default: 'Karda', max: 128, levels: ['operations'], merge: 'replace', consumer: 'operations header', timing: 'display' },
    'operations.description': { label: "\u8FD0\u8425\u8BF4\u660E", type: 'string', default: '', max: 2000, levels: ['operations'], merge: 'replace', consumer: 'operations overview', timing: 'display' },
    'operations.announcement': { label: "\u8FD0\u8425\u516C\u544A", type: 'string', default: '', max: 2000, levels: ['operations'], merge: 'replace', consumer: 'operations overview', timing: 'display' },
    'operations.supportUrl': { label: "\u8FD0\u8425\u652F\u6301HTTPS\u5730\u5740", type: 'string', default: '', max: 2048, levels: ['operations'], merge: 'replace', consumer: 'operations overview', timing: 'display' },
    'production.enabled': { label: "\u5141\u8BB8\u751F\u4EA7\u4EFB\u52A1\u6267\u884C", type: 'boolean', default: true, levels: standard, merge: 'and', consumer: 'core enqueue/worker', timing: 'current_fence' },
    'production.automaticEnabled': { label: "\u5141\u8BB8\u5DF2\u6388\u6743\u7684\u540E\u53F0\u81EA\u52A8\u4EFB\u52A1", type: 'boolean', default: true, levels: standard, merge: 'and', consumer: 'unified production scheduler', timing: 'current_fence' },
    'production.maxAttempts': { label: "\u4EFB\u52A1\u6700\u591A\u5C1D\u8BD5\u6B21\u6570", type: 'number', default: 5, min: 1, max: 5, levels: standard, merge: 'min', consumer: 'core worker claim/retry', timing: 'current_fence' },
    'sync.minIntervalMinutes': { label: "\u540C\u6B65\u6700\u5C0F\u95F4\u9694\uFF08\u5206\u949F\uFF09", type: 'number', default: 0, min: 0, max: 10080, levels: standard, merge: 'max', consumer: 'core sync/scan commit', timing: 'current_fence' },
    'source.maxBytes': { label: "\u6765\u6E90\u6587\u4EF6\u5927\u5C0F\u4E0A\u9650\uFF08\u5B57\u8282\uFF09", type: 'number', default: 8388608, min: 1024, max: 8388608, levels: standard, merge: 'min', consumer: 'core upload/proposal/worker', timing: 'current_fence' },
    'source.formats': { label: "\u5141\u8BB8\u7684\u6765\u6E90\u683C\u5F0F", type: 'set', default: ['text/plain', 'text/markdown', 'text/csv', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'], options: ['text/plain', 'text/markdown', 'text/csv', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'], levels: standard, merge: 'intersection', consumer: 'core upload/proposal/worker', timing: 'current_fence' },
    'publication.blockWarnings': { label: "\u5B58\u5728\u8D28\u91CF\u8B66\u544A\u65F6\u963B\u6B62\u53D1\u5E03", type: 'boolean', default: false, levels: standard, merge: 'and', consumer: 'core manifest/project publish', timing: 'current_fence' },
    'supply.topK': { label: "\u77E5\u8BC6\u7ED3\u679C\u6570\u91CF\u4E0A\u9650", type: 'number', default: 100, min: 1, max: 100, levels: [...standard, 'personal'], merge: 'min', consumer: 'supply resolver', timing: 'current_fence' },
    'supply.contextBytes': { label: "\u4E0A\u4E0B\u6587\u4E0E\u54CD\u5E94\u5927\u5C0F\u4E0A\u9650\uFF08\u5B57\u8282\uFF09", type: 'number', default: 262144, min: 4096, max: 262144, levels: [...standard, 'personal'], merge: 'min', consumer: 'supply execution/original', timing: 'current_fence' },
    'supply.maxLibraries': { label: "\u7EC4\u5408\u77E5\u8BC6\u5E93\u6570\u91CF\u4E0A\u9650", type: 'number', default: 20, min: 1, max: 20, levels: standard, merge: 'min', consumer: 'supply DAG resolver', timing: 'current_fence' },
    'supply.maxDepth': { label: "\u7EC4\u5408\u5D4C\u5957\u5C42\u7EA7\u4E0A\u9650", type: 'number', default: 4, min: 1, max: 4, levels: standard, merge: 'min', consumer: 'supply DAG resolver', timing: 'current_fence' },
    'supply.actions': { label: "\u5141\u8BB8\u7684\u77E5\u8BC6\u670D\u52A1\u52A8\u4F5C", type: 'set', default: ['discover', 'search', 'fact', 'evidence', 'graph', 'context', 'original', 'export', 'feedback', 'trace'], options: ['discover', 'search', 'fact', 'evidence', 'graph', 'context', 'original', 'export', 'feedback', 'trace'], levels: standard, merge: 'intersection', consumer: 'supply resolver/catalog', timing: 'current_fence' },
    'supply.defaultService': { label: "\u9ED8\u8BA4\u77E5\u8BC6\u670D\u52A1ID", type: 'string', default: '', max: 36, levels: ['product_default', 'tenant', 'personal'], merge: 'replace', consumer: 'supply default ref resolver', timing: 'next_execution' },
    'supply.kbIds': { label: "\u6D88\u8D39\u77E5\u8BC6\u5E93\u8303\u56F4\uFF08\u7A7A\u4E3A\u4E0D\u989D\u5916\u9650\u5236\uFF09", type: 'set', default: [], levels: ['tenant', 'personal'], merge: 'intersection', consumer: 'supply leaf resolver', timing: 'current_fence' },
    'graph.maxNodes': { label: "\u56FE\u8C31\u5C55\u793A\u8282\u70B9\u4E0A\u9650", type: 'number', default: 100, min: 1, max: 100, levels: [...standard, 'personal'], merge: 'min', consumer: 'supply graph projection', timing: 'current_fence' },
    'graph.layout': { label: "\u56FE\u8C31\u5E03\u5C40", type: 'enum', default: 'force', options: ['force', 'circular', 'grid'], levels: ['product_default', 'tenant', 'personal'], merge: 'replace', consumer: 'G6 renderer', timing: 'display' }
};
// Historical personal rows remain auditable but never participate in execution.
export const REGISTRY_VERSION = 'karda-config/v2';
export const OPEN_KEYS:Partial<Record<Level,string[]>>={tenant:['production.automaticEnabled','publication.blockWarnings','supply.defaultService','supply.kbIds'],library:['production.automaticEnabled','publication.blockWarnings']};
export function writableKey(key:string,level:Level){return !!REGISTRY[key]?.levels.includes(level)&&level!=='personal'&&(!OPEN_KEYS[level]||OPEN_KEYS[level]!.includes(key));}
export function editableValues(values:Record<string,any>,old:Record<string,any>,level:Level){
 if(level==='personal')throw Error('config_personal_retired');const valid=validate(values,level);
 for(const [key,value]of Object.entries(valid))if(!writableKey(key,level)&&(!Object.hasOwn(old,key)||fingerprint(old[key])!==fingerprint(value)))throw Error('config_override_closed');
 return valid;
}
export function groupFor(key:string){return key.startsWith('operations.')?'产品信息':/^(production|sync|source)\./.test(key)?'知识建设与运行':key.startsWith('publication.')?'发布质量':key.startsWith('graph.')?'图谱展示':'知识服务';}
export function validate(values: unknown, level: Level): Record<string, any> { if (!LEVELS.includes(level) || !values || typeof values !== 'object' || Array.isArray(values))
    throw Error('config_invalid_input'); const result: Record<string, any> = {}; for (const [key, v] of Object.entries(values)) {
    const d = REGISTRY[key];
    if (!d || !d.levels.includes(level))
        throw Error('config_invalid_key');
    if (d.type === 'number' && (!Number.isSafeInteger(v) || Number(v) < d.min! || Number(v) > d.max!) || d.type === 'boolean' && typeof v !== 'boolean' || d.type === 'enum' && !d.options?.includes(String(v)) || d.type === 'string' && (typeof v !== 'string' || v.length > d.max!) || d.type === 'set' && (!Array.isArray(v) || v.length > 100 || new Set(v).size !== v.length || v.some(x => typeof x !== 'string' || d.options && !d.options.includes(x))))
        throw Error('config_invalid_value');
    if (key === 'operations.supportUrl' && v) {
        let u: URL;
        try {
            u = new URL(String(v));
        }
        catch {
            throw Error('config_invalid_value');
        }
        if (u.protocol !== 'https:' || u.username || u.password || u.hash)
            throw Error('config_invalid_value');
    }
    if (key === 'supply.defaultService' && v && !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(String(v)) || key === 'supply.kbIds' && (v as any[]).some(x => !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x)))
        throw Error('config_invalid_value');
    result[key] = v;
} return result; }
export interface Layer {
    level: Level;
    scope_key: string;
    revision: number;
    values: Record<string, any>;
}
export function effective(layers: Layer[]) { const values: Record<string, any> = {}, explain: Record<string, any> = {}; const order: Level[] = ['operations', 'product_default', 'tenant', 'library', 'product_force']; for (const [key, d] of Object.entries(REGISTRY)) {
    let v = d.default;
    const chain: any[] = [];
    for (const level of order)
        for (const l of layers.filter(l => l.level === level)) {
            if (!Object.hasOwn(l.values, key))
                continue;
            const candidate = validate({ [key]: l.values[key] }, level)[key];
            const before = v;
            const restrict = level === 'product_force' || level==='library' && d.merge !== 'replace' && !OPEN_KEYS.library!.includes(key);
            if (restrict) {
                if (d.merge === 'min')
                    v = Math.min(v, candidate);
                else if (d.merge === 'max')
                    v = Math.max(v, candidate);
                else if (d.merge === 'and')
                    v = key === 'publication.blockWarnings' ? v || candidate : v && candidate;
                else if (d.merge === 'intersection')
                    v = key === 'supply.kbIds' ? (v.length ? v.filter((x: string) => !candidate.length || candidate.includes(x)) : candidate) : v.filter((x: string) => candidate.includes(x));
                else
                    v = candidate;
            }
            else
                v = candidate;
            chain.push({ level, revision: l.revision, requested: candidate, effective: v, constrained: fingerprint(candidate) !== fingerprint(v), previous: before });
        }
    for(const step of chain)step.constrained=fingerprint(step.requested)!==fingerprint(v);values[key] = v;
    explain[key] = { value: v, source: chain.at(-1)?.level ?? 'factory', chain, consumer: d.consumer, timing: d.timing };
} const scopes=layers.filter(l=>l.level!=='personal').map(l=>l.values['supply.kbIds']).filter((v:any)=>Array.isArray(v)&&v.length);const scopeDenied=scopes.length>0&&scopes.reduce((a:string[],b:string[])=>a.filter(x=>b.includes(x))).length===0;return { scopeDenied,schema: REGISTRY_VERSION, values, explain, revisions: layers.map(l => ({ level: l.level, scope: l.scope_key, revision: l.revision })), hash: fingerprint({schema:REGISTRY_VERSION,layers:layers.filter(l=>l.level!=='personal')}) }; }
export type Effective = ReturnType<typeof effective>;
export function failure(e: unknown) { const m = e instanceof Error ? e.message : ''; const code = /^config_[a-z_]+$/.test(m) ? m : /unauthenticated|session_revoked/.test(m) ? 'config_unauthenticated' : /forbidden|not_associated/.test(m) ? 'config_forbidden' : /changed|stale/.test(m) ? 'config_conflict' : 'config_unavailable'; return { code, status: /personal_retired/.test(code)?410:/override_closed/.test(code)?400:/unauthenticated/.test(code) ? 401 : /forbidden/.test(code) ? 403 : /not_found/.test(code) ? 404 : /conflict|changed/.test(code) ? 409 : /invalid|unchanged/.test(code) ? 400 : 503 }; }
