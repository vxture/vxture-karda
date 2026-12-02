/** Explicit intent never grants authority; both transports use the existing live realm adapters. */
export const REALMS = ['customer','workforce'] as const;
export type KnowledgeRealm = typeof REALMS[number];
export function knowledgeRealm(value: unknown): KnowledgeRealm | null { return value === 'customer' || value === 'workforce' ? value : null; }
export function knowledgeHref(realm: KnowledgeRealm, path = '', extra: Record<string,string> = {}) {
 const clean = path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
 return '/knowledge'+(clean?'/'+clean:'')+'?'+new URLSearchParams({...extra,as:realm});
}
export function workbenchEndpoint(realm:KnowledgeRealm,kind:'core'|'supply',stamp?:string){return '/api/knowledge/workbench/'+realm+'/'+(stamp?encodeURIComponent(stamp)+'/':'')+kind;}

export type KnowledgeShellContext={realm:KnowledgeRealm;principal:string;team:string;space:string};
export type KnowledgeShellIdentity={context:KnowledgeShellContext;contexts:KnowledgeShellContext[]};
