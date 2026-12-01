'use client';
import {refreshConfirmed,savedRefreshPending} from './command-refresh';
import { useEffect, useState, useRef } from 'react';
import {inventoryMessages} from './ui-errors';
import PublicGraph from '../../operations/graph';
type Item = {
    id: string;
    content_id: string;
    kind: string;
    title: string;
    body: string;
    version: number;
    candidate_state?: string;
    source_revision_id: string | null;
    start_offset: number | null;
    end_offset: number | null;
};
type Task = {
    id: string;
    source_id: string | null;
    kind: string;
    state: string;
    revision: number;
    attempt: number;
    error_code: string | null;
    result: Record<string, unknown> | null;
};
type Connection = {
    id: string;
    config: Record<string, any>;
    rights: string;
    state: string;
    revision: number;
    cursor: string | null;
};
type Production = {
    history: {
        assertions: any[];
        entities: any[];
        evidence: any[];
    };
    tasks: Task[];
    connections: Connection[];
    assets: {
        id: string;
        source_id: string;
        filename: string;
        mime: string;
        byte_size: number;
    }[];
    snapshots: {
        revision_id: string;
        locators: {
            start: number;
            end: number;
            page?: number;
            ordinal: number;
        }[];
    }[];
    projections: {
        release_id: string;
        state: string;
        error_code: string | null;
        required: unknown;
    }[];
    events: {
        task_id: string;
        step: string;
        state: string;
        note: string;
    }[];
};
const field = 'w-full min-w-0 rounded border border-border bg-background p-2';
const messages: Record<string, string> = {...inventoryMessages, core_runos_execution_required:'Runos执行授权尚未就绪，请在生产执行与用量页面检查',core_runos_unavailable:'Runos网关尚未配置或不可用',core_capability_read_required:'仅支持连接器的同步只读操作',core_capability_contract_invalid:'能力版本、类型或状态与采集要求不一致',core_capability_text_required:'返回数据中未找到指定的有效正文，请核对字段映射',core_external_outcome_unknown: '外部调用结果未确认；已暂停再次调用，请先核对调用记录，避免重复费用', core_pending_candidates: '还有待确认候选，请先接受或剔除', core_operations_model_accounting_required: '当前执行入口缺少运营模型授权，请进入生产执行与用量管理检查', core_operations_execution_required:'平台执行条件尚未就绪，请检查成本主体、额度与执行通道', core_execution_revoked:'任务执行授权已撤销或失效，请重新授权', core_execution_authorization_required:'任务授权请求待确认，请在生产执行与用量页面恢复原请求', core_current_authority_required: '当前委托已失效，请登录后重新授权恢复任务', core_source_changed: '来源修订已变化，请按当前来源重新加工', core_task_changed: '任务已暂停、取消或租约变化，旧结果未提交', core_forbidden: '当前角色无此操作权限', core_projection_invalid: '图投影校验未通过，保留上一有效版本', core_scan_incomplete: '扫描不完整，保留检查点与来源，请检查后重试', source_extraction_refused:'原生文字提取未完成；扫描PDF请创建OCR任务，原件已保留', core_task_busy:'任务已由后台领取或已结束，请刷新任务状态', core_model_unavailable: '模型服务当前不可用', core_session_renewal_required: '会话需要重新登录后恢复任务' };
export default function ProductionPanel({ endpoint, kb, contents, quality, actions, note, onChanged, projectionPolicy }: {
    projectionPolicy:{graph_enabled:boolean;embedding_model:string|null};
    endpoint: string;
    kb: string;
    contents: Item[];
    quality: {
        canSubmit: boolean;
        counts: {
            errors: number;
            warnings: number;
        };
        issues: {
            contentId: string;
            code: string;
            severity: string;
            related?: string[];
        }[];
    };
    actions: string[];
    note: string;
    onChanged: () => Promise<void>;
}) {
    const targetRef=useRef<HTMLDivElement>(null),loadVersion=useRef(0);
    const [candidateSource,setCandidateSource]=useState(''),[selectedCandidates,setSelectedCandidates]=useState<string[]>([]),[batchConfirmed,setBatchConfirmed]=useState(false);
    useEffect(()=>{setSelectedCandidates([]);setBatchConfirmed(false);},[contents,kb]);
    useEffect(()=>{setCandidateSource('');},[kb]);
    const [targetTask,setTargetTask]=useState(''),[needsRefresh,setNeedsRefresh]=useState(false);
    const [tab, setTab] = useState('sources'), [data, setData] = useState<Production | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [query, setQuery] = useState(''), [published, setPublished] = useState<any>(null), [focus, setFocus] = useState<Item | null>(null), [connection, setConnection] = useState<Connection | null>(null), [connectionKind, setConnectionKind] = useState('page'), [preview, setPreview] = useState<string | null>(null), [graphMode, setGraphMode] = useState('published');
    const can = (a: string) => actions.includes(a);
    async function request(url: string, body?: unknown) { const r = await fetch(url, { cache: 'no-store', ...(body ? { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body), ...(body instanceof FormData ? {} : { headers: { 'Content-Type': 'application/json' } }) } : {}) }); const x = await r.json(); if (!r.ok || x.done === false)
        throw Error(messages[x.error] ?? x.error ?? '操作未完成'); return x; }
    async function refresh(focusTask=targetTask) {const version=++loadVersion.current;const result=await request(endpoint + '?id=' + kb + '&view=production'+(focusTask?'&task='+encodeURIComponent(focusTask):''));if(version===loadVersion.current)setData(result); }
    useEffect(()=>{const p=new URLSearchParams(window.location.search);if(p.get('id')===kb&&p.get('task')){setTargetTask(p.get('task')!);setTab('tasks');}},[kb]);
    useEffect(()=>{if(tab==='tasks'&&data?.tasks.some(t=>t.id===targetTask))targetRef.current?.scrollIntoView({block:'center'});},[targetTask,tab,data?.tasks.length]);
    useEffect(() => { let live = true;const version=++loadVersion.current; setData(null); setPublished(null); setFocus(null); setPreview(null); void request(endpoint + '?id=' + kb + '&view=production').then(x => { if (live&&version===loadVersion.current)
        setData(x); }).catch(e => { if (live)
        setMessage(e.message); }); return () => { live = false; }; }, [endpoint, kb, targetTask]);
    async function act(c: Record<string, unknown>) { if(needsRefresh){setMessage(savedRefreshPending);return;}if (!note.trim()) {
        setMessage('请先在工作台填写操作原因');
        return;
    } setBusy(true); try {
        const result=await request(endpoint, { id: kb, requestId: crypto.randomUUID(), note, ...c });
        if(result.taskId){setTargetTask(result.taskId);setTab('tasks');const u=new URL(window.location.href);u.searchParams.set('id',kb);u.searchParams.set('task',result.taskId);window.history.replaceState(null,'',u);}
        const fresh=await refreshConfirmed([()=>refresh(result.taskId??targetTask),onChanged]);
        setNeedsRefresh(!fresh);setMessage(fresh?'操作已保存':savedRefreshPending);
    }
    catch (e) {
        setMessage(e instanceof Error ? e.message : '操作失败');
    }
    finally {
        setBusy(false);
    } }
    const sources = contents.filter(c => c.kind === 'source');
    const reviewItems=contents.filter(i=>i.kind!=='source'&&(!candidateSource||i.source_revision_id===candidateSource));
    const pendingItems=reviewItems.filter(i=>i.candidate_state==='pending');
    const selectedItems=pendingItems.filter(i=>selectedCandidates.includes(i.content_id));
    return <section id='knowledge-production' className='scroll-mt-4 min-w-0 space-y-4 rounded border border-border p-4'><nav aria-label='知识生产功能' className='flex flex-wrap gap-2'>{[['sources', '来源与同步'], ['tasks', '加工任务'], ['quality', '质量与证据'], ['explore', '发布检索与图谱'], ['history', '历史知识']].map(([key, label]) => <button key={key} aria-pressed={tab === key} className={'rounded border px-3 py-2 ' + (tab === key ? 'bg-blue-50 font-semibold text-blue-700' : '')} onClick={() => setTab(key)}>{label}</button>)}</nav><p role='status'>{message}</p>{preview && <section className='rounded border p-3'><button onClick={() => setPreview(null)}>关闭预览</button><img className='h-auto max-w-full' src={preview} alt='已授权来源的视觉区域' onError={() => setMessage('原件预览暂不可用，请下载核对')}/></section>}<button disabled={busy} className='underline' onClick={()=>{setBusy(true);void refreshConfirmed([refresh,onChanged]).then(fresh=>{setNeedsRefresh(!fresh);setMessage(fresh?'状态已刷新':savedRefreshPending);}).finally(()=>setBusy(false));}}>刷新任务与同步状态</button>
 {tab === 'sources' && <>{(endpoint.startsWith('/api/operations/')||endpoint.startsWith('/api/knowledge/workbench/workforce/'))&&can('production')&&can('source')&&can('edit')&&<form className='grid gap-3 rounded border p-4 sm:grid-cols-2' onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{void act({action:'capability',capability:f.get('capability'),version:f.get('version'),operation:f.get('operation'),arguments:JSON.parse(String(f.get('arguments'))),textPath:f.get('textPath'),title:f.get('title'),rights:f.get('rights'),uri:f.get('uri')});}catch{setMessage('调用参数需要有效的 JSON 对象');}}}><h4 className='font-semibold sm:col-span-2'>通过 Runos 采集知识来源</h4><p className='text-sm sm:col-span-2'>仅支持已授权连接器的同步只读操作，使用固定版本。结果作为待确认来源入库，核对权利与有效性后再加工、审核、发布。</p>{[['capability','能力标识'],['version','固定版本，例如 1.0.0'],['operation','只读操作名称'],['textPath','结果正文字段路径，例如 data.text'],['title','来源标题'],['rights','权利和使用范围'],['uri','原始来源 HTTPS 地址']].map(([key,label])=><label key={key}>{label}<input className={field} name={key} required maxLength={key==='rights'?4000:512}/></label>)}<label>调用参数（JSON）<textarea className={field} name='arguments' required defaultValue='{}' maxLength={32768}/></label><button disabled={busy} className='rounded border p-2'>创建采集任务</button></form>}<div className='space-y-2'>{sources.map(s => <article className='rounded border p-3' key={s.id}><h4>{s.title}</h4><div className='flex flex-wrap gap-3'>{data?.assets.filter(a => a.source_id === s.content_id).map(a => <a key={a.id} href={endpoint + '?id=' + kb + '&view=original&asset=' + a.id} className='underline'>{a.filename}（{a.byte_size}字节）</a>)}{can('production')&&can('source')&&can('edit') && <><button disabled={busy} onClick={() => void act({ action: 'process', sourceId: s.content_id })}>生成原生候选</button><button disabled={busy} onClick={() => void act({ action: 'process', sourceId: s.content_id, modelExtraction: true })}>模型抽取候选</button><button disabled={busy} onClick={() => void act({ action: 'visual', sourceId: s.content_id })}>检查视觉证据</button></>}</div></article>)}</div>
 {can('source') && <form className='grid gap-3 rounded border p-4 sm:grid-cols-2' onSubmit={e => { e.preventDefault(); if (!note.trim()) {
            setMessage('请先填写操作原因');
            return;
        } const form = new FormData(e.currentTarget); form.set('id', kb); form.set('requestId', crypto.randomUUID()); setBusy(true); void request(endpoint, form).then(async () => { await refresh(); await onChanged(); setMessage('原件已保留，解析任务已创建'); }).catch(e => setMessage(e.message)).finally(() => setBusy(false)); }}><h4 className='font-semibold sm:col-span-2'>上传与解析来源</h4><input className={field} type='file' name='file' aria-label='来源文件' required accept='.txt,.md,.pdf,.docx,.xlsx,.pptx,.png,.jpg,.jpeg'/><input className={field} name='title' required placeholder='来源标题' aria-label='上传来源标题'/><input className={field} name='uri' type='url' required placeholder='https:// 原始来源地址' aria-label='原始来源地址'/><input className={field} name='rights' required placeholder='权利与使用范围' aria-label='上传来源权利'/><label>来源有效性<select className={field} name='validity'><option value='unknown'>待人工确认</option><option value='current'>已确认当前有效</option><option value='historical'>历史有效</option></select></label><button disabled={busy} className='rounded border p-2'>保留原件并解析</button></form>}
 <h4 className='font-semibold'>网页与API连接器</h4>{data?.connections.map(c => <article key={c.id} className='space-y-2 rounded border p-3'><h5>{String(c.config.name)} · {c.state}</h5><p className='break-all'>{String(c.config.url)}</p><div className='flex flex-wrap gap-3'>{can('source') && <><button onClick={() => { setConnection(c); setConnectionKind(String(c.config.kind)); }}>编辑配置</button><button disabled={busy} onClick={() => void act({ action: 'sync', connectionId: c.id })}>立即同步</button><button disabled={busy} onClick={() => void act({ action: 'connectionState', connectionId: c.id, expectedRevision: c.revision, state: c.state === 'active' ? 'paused' : 'active' })}>{c.state === 'active' ? '暂停' : '恢复'}</button></>}</div>{c.cursor && <small className='break-all'>检查点：{c.cursor}</small>}</article>)}
 {can('source') && <form key={connection?.id ?? 'new'} className='grid gap-3 rounded border p-4 sm:grid-cols-2' onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), api = { itemsPath: String(f.get('itemsPath') ?? ''), idPath: String(f.get('idPath') ?? ''), titlePath: String(f.get('titlePath') ?? ''), contentPath: String(f.get('contentPath') ?? ''), deletedPath: '', nextPath: String(f.get('nextPath') ?? ''), pagination: String(f.get('pagination') ?? 'none'), parameter: 'page', start: 1, pageSize: 100, cursorPath: '', cursorParameter: 'cursor' }; void act({ action: 'connectionSave', connectionId: connection?.id ?? crypto.randomUUID(), expectedRevision: connection?.revision ?? 0, rights: f.get('rights'), secret: f.get('secret'), config: { kind: connectionKind, name: f.get('name'), url: f.get('url'), discovery: 'links', includePaths: [], excludePaths: [], maxPages: 20, intervalMinutes: Number(f.get('intervalMinutes') ?? 0), reconcile: false, auth: f.get('auth'), headerName: 'x-api-key', api } }); }}><h5 className='font-semibold sm:col-span-2'>{connection ? '编辑连接器' : '新建连接器'}</h5><input className={field} name='name' required placeholder='连接器名称' defaultValue={String(connection?.config.name ?? '')}/><input className={field} name='url' type='url' required placeholder='https:// 来源地址' defaultValue={String(connection?.config.url ?? '')}/><label>类型<select className={field} value={connectionKind} onChange={e => setConnectionKind(e.target.value)}><option value='page'>单网页</option><option value='site'>站点链接</option><option value='api'>JSON API</option></select></label><label>自动同步间隔（分钟，0为手动）<input className={field} type='number' min={0} max={10080} name='intervalMinutes' defaultValue={Number(connection?.config.intervalMinutes ?? 0)}/></label><input className={field} name='rights' required placeholder='来源权利范围' defaultValue={connection?.rights}/><label>鉴权<select className={field} name='auth' defaultValue={String(connection?.config.auth ?? 'none')}><option value='none'>无凭据</option><option value='bearer'>Bearer</option><option value='basic'>Basic 用户名:密码</option><option value='header'>X-API-Key</option></select></label><input className={field} name='secret' type='password' autoComplete='new-password' placeholder='新凭据，留空保留已有值'/>{connectionKind === 'api' && <><input name='itemsPath' className={field} placeholder='条目数组路径，如 data.items' defaultValue={connection?.config.api?.itemsPath}/><input name='idPath' className={field} placeholder='条目标识字段，如 id' defaultValue={connection?.config.api?.idPath}/><input name='titlePath' className={field} placeholder='标题字段，如 title' defaultValue={connection?.config.api?.titlePath}/><input name='contentPath' className={field} placeholder='正文字段，如 content' defaultValue={connection?.config.api?.contentPath}/><input name='nextPath' className={field} placeholder='下一页字段，如 next' defaultValue={connection?.config.api?.nextPath}/><select name='pagination' className={field} defaultValue={connection?.config.api?.pagination ?? 'none'}><option value='none'>单页</option><option value='next'>下一页URL</option><option value='page'>页码</option><option value='cursor'>游标</option></select></>}<button disabled={busy} className='rounded border p-2'>保存连接器</button>{connection && <button type='button' onClick={() => setConnection(null)}>取消编辑</button>}</form>}</>}
 {tab === 'tasks' && <>{targetTask&&data&&!data.tasks.some(t=>t.id===targetTask)&&<p role='alert'>链接中的任务不存在或当前身份不可访问。</p>}<p>后台在有效委托期间执行；会话或权限失效会暂停。可重新登录后恢复，也可以执行一轮任务查看结果。</p><div className='space-y-3'>{data?.tasks.map(t => <article key={t.id} ref={t.id===targetTask?targetRef:undefined} className={'space-y-2 rounded border p-3 '+(t.id===targetTask?'border-blue-500 bg-blue-50':'')}><h4>{({ parse: '来源解析', scan: '来源同步', process: '知识候选', project: '发布投影', visual: '视觉证据', ocr: 'OCR识别', capability:'Runos知识采集' } as Record<string, string>)[t.kind]} · {t.state}</h4>{(endpoint.startsWith('/api/operations/')||endpoint.startsWith('/api/knowledge/workbench/workforce/'))&&<a className='underline' href={'/operations/execution?task='+t.id}>执行授权与费用记录</a>}<p>尝试 {t.attempt} · 修订 {t.revision}</p>{t.error_code && <p role='alert'>{messages[t.error_code] ?? t.error_code}</p>}<div className='flex flex-wrap gap-3'>{(t.kind==='project'?can('publish'):can('production')&&can('source')&&(!['process','ocr','visual','capability'].includes(t.kind)||can('edit')) ) && t.state !== 'done' && <><button disabled={busy} onClick={() => void act({ action: 'runTask', taskId: t.id })}>执行一轮</button>{['pause', 'cancel', 'retry', 'resume'].map(op => <button key={op} disabled={busy} onClick={() => void act({ action: 'taskControl', taskId: t.id, expectedRevision: t.revision, operation: op })}>{({ pause: '暂停', cancel: '取消', retry: '重新授权重试', resume: '重新授权恢复' } as Record<string, string>)[op]}</button>)}</>}</div>{t.kind === 'visual' && Array.isArray(t.result?.locators) && <div className='space-y-2'>{(t.result.locators as any[]).map(v => <article key={v.key}><p>{v.kind} · {v.key} · {v.nativeText?.slice(0, 500)}</p>{data.assets.find(a => a.source_id === t.source_id) && <button className='underline' onClick={() => setPreview(endpoint + '?id=' + kb + '&view=preview&asset=' + data.assets.find(a => a.source_id === t.source_id)!.id + '&key=' + encodeURIComponent(v.key))}>预览视觉原件</button>}</article>)}</div>}<details><summary>步骤记录</summary>{data.events.filter(e => e.task_id === t.id).map((e, i) => <p key={i}>{e.step} · {e.state} · {e.note}</p>)}{t.result && <p>完成结果：{Object.entries(t.result).filter(([, v]) => typeof v === 'string' || typeof v === 'number').map(([k, v]) => k + ': ' + v).join(' · ')}</p>}</details></article>)}</div>{can('production')&&can('source')&&can('edit') && <form className='flex flex-wrap gap-3 rounded border p-3' onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void act({ action: 'ocr', sourceId: f.get('sourceId'), model: f.get('model') }); }}><h4>扫描PDF识别</h4><select name='sourceId' className={field}>{sources.map(s => <option key={s.content_id} value={s.content_id}>{s.title}</option>)}</select><input name='model' className={field} placeholder='可选：固定OCR模型代码；默认使用已授权视觉端点'/><button disabled={busy}>创建OCR任务</button></form>}</>}
 {tab === 'quality' && <><p>质量检查：{quality.counts.errors} 项阻断，{quality.counts.warnings} 项提醒；{quality.canSubmit ? '可以提交内容复核' : '请先处理阻断项'}。</p>{quality.issues.map((q, i) => <article key={i} className='rounded border p-3'><p>{contents.find(x => x.content_id === q.contentId)?.title} · {({ candidate_pending: '候选待确认', source_qualification: '来源权利或有效性待确认', source_revision_changed: '依据修订已变化', evidence_locator: '证据定位无效', unknown_relation_type: '关系类型未在当前Schema声明', relation_type_mismatch: '关系端点类型不符', same_name_entities: '同名实体，保留独立身份', possible_conflict: '同题不同表述，请核对来源' } as Record<string, string>)[q.code] ?? q.code}</p>{q.related && can('edit') && <button disabled={busy} onClick={() => void act({ action: 'resolveConflict', contentIds: [q.contentId, ...(q.related ?? [])] })}>记录保留不同身份/观点</button>}</article>)}<p>自动候选需人工接受或剔除。发布前检查来源有效性、精确修订、证据范围及未决候选；内容复核及Owner自主确认仍在知识编辑区完成；候选接受不等于已发布或专业认可。</p>{can('edit')&&<fieldset className='space-y-3 rounded border p-3' disabled={busy}><legend>批量候选处置</legend><label>按精确来源筛选<select className={field} value={candidateSource} onChange={e=>{setCandidateSource(e.target.value);setSelectedCandidates([]);setBatchConfirmed(false);}}><option value=''>全部当前来源</option>{sources.map(s=><option key={s.id} value={s.id}>{s.title} · {s.id.slice(0,8)}</option>)}</select></label><p>当前范围待确认 {pendingItems.length} 项，已选择 {selectedItems.length} 项。批量操作只处理明确选中且版本未变的候选；任一项变化则整批不提交。</p><div className='flex flex-wrap gap-3'><button disabled={!pendingItems.length||pendingItems.length>500} onClick={()=>{setSelectedCandidates(pendingItems.map(i=>i.content_id));setBatchConfirmed(false);}}>选择当前范围待确认候选</button><button onClick={()=>{setSelectedCandidates([]);setBatchConfirmed(false);}}>清空候选选择</button></div><label className='flex gap-2'><input type='checkbox' checked={batchConfirmed} onChange={e=>setBatchConfirmed(e.target.checked)}/>已核对选中内容及精确来源，接受仅表示候选整理确认</label><div className='flex flex-wrap gap-3'>{['accepted','rejected'].map(state=><button key={state} disabled={!selectedItems.length||selectedItems.length>500||(state==='accepted'&&!batchConfirmed)} onClick={()=>void act({action:'candidateBatch',state,items:selectedItems.map(i=>({contentId:i.content_id,expectedContentVersion:i.version}))})}>{state==='accepted'?'接受选中候选':'剔除选中候选'}</button>)}</div></fieldset>}{reviewItems.map(i => <article className='space-y-2 rounded border p-3' key={i.id}><h4>{i.title} · {i.candidate_state ?? 'accepted'}</h4>{can('edit')&&i.candidate_state==='pending'&&<label className='flex gap-2'><input type='checkbox' aria-label={'选择候选 '+i.title} checked={selectedCandidates.includes(i.content_id)} disabled={busy} onChange={e=>{setSelectedCandidates(ids=>e.target.checked?[...ids,i.content_id]:ids.filter(id=>id!==i.content_id));setBatchConfirmed(false);}}/>加入批量处置</label>}<p className='whitespace-pre-wrap'>{i.body}</p><div className='flex flex-wrap gap-3'><button className='underline' onClick={() => setFocus(i)}>核对证据</button>{can('edit') && ['accepted', 'rejected'].map(state => <button disabled={busy} key={state} onClick={() => void act({ action: 'candidate', contentId: i.content_id, expectedContentVersion: i.version, state })}>{state === 'accepted' ? '接受' : '剔除'}</button>)}</div></article>)}{focus && <section className='rounded border p-3'><h4>精确来源核对</h4>{(() => { const source = contents.find(s => s.id === focus.source_revision_id); const locator = data?.snapshots.find(s => s.revision_id === focus.source_revision_id)?.locators.find(l => l.start < Number(focus.end_offset) && l.end > Number(focus.start_offset)); return source ? <><p>{source.title} · {locator?.page ? '第' + locator.page + '页' : '定位' + (locator?.ordinal ?? '')}</p><p className='whitespace-pre-wrap'>{source.body.slice(focus.start_offset ?? 0, focus.end_offset ?? source.body.length)}</p><small>来源修订 {source.id}</small></> : <p role='alert'>依据已变化，请重新核对来源</p>; })()}</section>}</>}
 {tab === 'history' && <section className='space-y-3'><p>迁入前的事实、实体和证据保留原始身份及裁决，只读展示，每类最多展示最近200项。它们不会自动进入新发布；请依据迁入来源重新加工、核验后发布。</p>{data?.history.assertions.map(a => <article key={a.id} className='rounded border p-3'><h4>{a.subject ?? a.kind}</h4><p>{a.statement}</p><small>{a.verification_state} · {a.id}</small>{data.history.evidence.filter(e => e.assertion_id === a.id).map(e => <p key={e.id}>{e.stance} · {e.excerpt ?? e.supports_id} · 原文档 {e.document_id ?? '关联事实'} / 版本 {e.document_version ?? ''}</p>)}</article>)}{data?.history.entities.map(e => <p key={e.id}>{e.name} · {e.kind} · {e.id}</p>)}</section>}
 {tab === 'explore' && <><label>图谱范围<select className={field} value={graphMode} onChange={e => setGraphMode(e.target.value)}><option value='published'>当前有效发布</option><option value='maintenance'>维护候选（未发布）</option></select></label>{graphMode === 'maintenance' && <><p className='rounded border bg-amber-50 p-3 text-amber-900'>维护候选视图，包含待审内容，只用于知识维护；智能体消费仅使用有效发布。</p><PublicGraph data={{ nodes: contents.filter(x => x.kind !== 'relation' && x.candidate_state !== 'rejected').map(x => ({ id: x.content_id, label: x.title, kind: x.kind })), edges: contents.filter(x => x.candidate_state !== 'rejected').flatMap((x: any) => x.kind === 'relation' && x.subject_id && x.object_id ? [{ id: x.content_id, source: x.subject_id, target: x.object_id, label: x.predicate }] : x.source_revision_id && contents.find(s => s.id === x.source_revision_id) ? [{ id: x.content_id + '-source', source: x.content_id, target: contents.find(s => s.id === x.source_revision_id)!.content_id, label: 'evidence' }] : []) }}/></>}{graphMode === 'published' && <><form className='flex flex-wrap gap-3' onSubmit={e => { e.preventDefault(); setPublished(null);setMessage('');setBusy(true); void request(endpoint + '?id=' + kb + '&view=published&q=' + encodeURIComponent(query)).then(setPublished).catch(e => setMessage(e.message)).finally(() => setBusy(false)); }}><input className={field} value={query} onChange={e => setQuery(e.target.value)} placeholder='搜索当前有效发布'/><button disabled={busy}>查询发布知识</button></form>{published && <><p>精确发布：{published.releaseId}</p><PublicGraph data={published.graph}/>{published.items.map((x: any) => <article key={x.id} className='rounded border p-3'><h4>{x.title}</h4><p className='whitespace-pre-wrap'>{x.body}</p><small>修订 {x.revisionId}</small></article>)}</>}</>}{data?.projections.map(p => <p key={p.release_id} className='break-all'>发布 {p.release_id} · {p.state} {p.error_code ? messages[p.error_code] ?? p.error_code : ''}</p>)}{can('production') && can('archive') && <ProjectionPolicyForm policy={projectionPolicy} busy={busy||needsRefresh} save={act}/>}</>}
 </section>;
}

function ProjectionPolicyForm({policy,busy,save}:{policy:{graph_enabled:boolean;embedding_model:string|null};busy:boolean;save:(c:Record<string,unknown>)=>Promise<unknown>}){const [graph,setGraph]=useState(policy.graph_enabled),[model,setModel]=useState(policy.embedding_model??'');useEffect(()=>{setGraph(policy.graph_enabled);setModel(policy.embedding_model??'');},[policy.graph_enabled,policy.embedding_model]);const dirty=graph!==policy.graph_enabled||model!==(policy.embedding_model??'');return <form className='space-y-2 rounded border p-3' onSubmit={e=>{e.preventDefault();void save({action:'projectionPolicy',graph,fulltext:true,embeddingModel:model});}}><h4>发布投影要求</h4><label><input type='checkbox' name='graph' checked={graph} onChange={e=>setGraph(e.target.checked)}/> 使用Jena验证图投影</label><input name='embeddingModel' value={model} onChange={e=>setModel(e.target.value)} className={field} placeholder='向量模型代码，留空不启用向量'/><p>当前已保存：Jena{policy.graph_enabled?'启用':'未启用'}，向量{policy.embedding_model||'未启用'}。</p>{dirty&&<p role='status'>有未保存的投影设置；当前有效发布保持原配置。</p>}<p className='text-sm'>启用的必需投影未就绪时不会切换有效版本。</p><button disabled={busy||!dirty}>保存投影要求</button></form>;}
