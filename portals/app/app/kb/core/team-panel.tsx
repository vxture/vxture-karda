'use client';
import { useEffect, useState } from 'react';
const field = 'w-full min-w-0 rounded border border-border bg-background p-2';
export default function TeamPanel({ endpoint, note, onChanged }: {
    endpoint: string;
    note: string;
    onChanged: () => Promise<void>;
}) {
    const [data, setData] = useState<any>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState('');
    async function refresh() { const r = await fetch(endpoint + '?view=teams', { cache: 'no-store' }), x = await r.json(); if (!r.ok)
        throw Error(x.error); setData(x); }
    useEffect(() => { setData(null); void refresh().catch(e => setMessage(e.message)); }, [endpoint]);
    async function act(c: any) { if (!note.trim()) {
        setMessage('请填写操作原因');
        return;
    } setBusy(true); try {
        const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: crypto.randomUUID(), note, ...c }) }), x = await r.json();
        if (!r.ok)
            throw Error(x.error);
        await refresh();
        await onChanged();
        setMessage('团队操作已保存');
    }
    catch (e) {
        setMessage(e instanceof Error ? e.message : '操作失败');
    }
    finally {
        setBusy(false);
    } }
    return <details className='space-y-3 rounded border p-4'><summary>团队与协作邀请</summary><p role='status'>{message}</p><button onClick={() => void refresh().catch(e => setMessage(e.message))}>刷新</button><form className='flex flex-wrap gap-3' onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void act({ action: 'teamCreate', teamId: crypto.randomUUID(), name: f.get('name') }); }}><label>新团队名称<input name='name' required className={field}/></label><button disabled={busy}>建立团队</button></form>{data?.teams.map((t: any) => <article key={t.id} className='space-y-2 rounded border p-3'><h4>{t.name} · {t.state} · {t.duty === 'manager' ? '团队负责人' : '成员'}</h4><p className='break-all text-sm'>团队标识 {t.id}（可交给知识库负责人发起协作邀请）</p>{t.duty!=='manager'&&<button disabled={busy} onClick={()=>void act({action:'teamClaim',teamId:t.id})}>认领无负责人的团队（需业务权限，已有负责人时拒绝）</button>}{t.duty === 'manager' && <><form className='grid gap-2 sm:grid-cols-3' onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void act({ action: 'teamInvite', teamId: t.id, realm: f.get('realm'), subject: f.get('subject'), expiresAt: new Date(String(f.get('expiresAt'))).toISOString() }); }}><select name='realm' className={field}><option value={t.workspace_ref ? 'customer' : 'workforce'}>{t.workspace_ref ? '客户成员' : '员工成员'}</option></select><input name='subject' required className={field} placeholder='正式成员subject，需本人接受'/><input name='expiresAt' type='datetime-local' required className={field}/><button disabled={busy}>邀请成员</button></form>{data.members.filter((m: any) => m.team_id === t.id).map((m: any) => <div className='flex flex-wrap gap-2' key={m.realm + m.subject}><span className='break-all'>{m.subject} · {m.duty} · {m.state}</span>{['member', 'manager'].map(d => <button key={d} disabled={busy} onClick={() => void act({ action: 'teamMember', teamId: t.id, realm: m.realm, subject: m.subject, expectedRevision: m.revision, duty: d, state: 'active' })}>{d === 'manager' ? '设为负责人' : '设为成员'}</button>)}<button disabled={busy} onClick={() => void act({ action: 'teamMember', teamId: t.id, realm: m.realm, subject: m.subject, expectedRevision: m.revision, duty: m.duty, state: 'inactive' })}>停用成员</button></div>)}<button disabled={busy} onClick={() => void act({ action: 'teamState', teamId: t.id, expectedRevision: t.revision, state: t.state === 'active' ? 'inactive' : 'active' })}>{t.state === 'active' ? '停用团队（须先交接责任库）' : '启用团队'}</button></>}</article>)}<h4>邀请记录</h4>{data?.invitations.map((i: any) => <article key={i.id} className='space-y-2 rounded border p-3'><p>{i.kind === 'team' ? '成员邀请' : '知识库协作邀请'} · {i.state}</p><p className='break-all'>邀请 {i.id} · 目标团队 {i.target_team ?? i.team_id}</p><p>{i.note} · 到期 {i.expires_at}</p><p>模式 {i.mode === 'direct' ? '受限直接维护' : '贡献提案'} · 许可动作 {i.actions.join('、')} · 内容范围 {i.content_ids.length ? i.content_ids.join('、') : '整库'}</p>{i.state === 'accepted' && i.kind === 'collaboration' && <button disabled={busy} onClick={() => void act({ action: 'collaborationLeave', invitationId: i.id, expectedRevision: i.revision })}>退出协作（保留贡献历史）</button>}{i.state === 'pending' && <div className='flex gap-3'><button disabled={busy} onClick={() => void act({ action: 'invitationAnswer', invitationId: i.id, expectedRevision: i.revision, answer: 'accept' })}>核验身份并接受</button><button disabled={busy} onClick={() => void act({ action: 'invitationAnswer', invitationId: i.id, expectedRevision: i.revision, answer: 'reject' })}>拒绝</button>{i.kind === 'team' && <button disabled={busy} onClick={() => void act({ action: 'teamInviteRevoke', invitationId: i.id, expectedRevision: i.revision })}>撤销发出的成员邀请</button>}</div>}</article>)}</details>;
}
