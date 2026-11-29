import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { getOidcConfig } from '../../auth/lib/config';
import { operationsConfig } from '../../operations/lib/config';
import { uuid, text, type AuthoritySnapshot } from './contract';
function key(realm: 'workforce' | 'customer') { const secret = realm === 'workforce' ? operationsConfig().clientSecret : getOidcConfig().clientSecret; if (secret.length < 16)
    throw Error('core_delegation_unconfigured'); return createHash('sha256').update('karda:unified-production:v1:' + realm + ':' + secret).digest(); }
export function seal(realm: 'workforce' | 'customer', bound: string, value: unknown) { const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key(realm), iv); cipher.setAAD(Buffer.from('karda:production:' + bound)); const payload = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]); return Buffer.concat([iv, cipher.getAuthTag(), payload]).toString('base64url'); }
export function open(realm: 'workforce' | 'customer', bound: string, value: string): unknown { try {
    if (value.length > 12000)
        throw Error();
    const raw = Buffer.from(value, 'base64url'), decipher = createDecipheriv('aes-256-gcm', key(realm), raw.subarray(0, 12));
    decipher.setAAD(Buffer.from('karda:production:' + bound));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
}
catch {
    throw Error('core_delegation_invalid');
} }
export interface Delegation {
    task: string;
    kb: string;
    subject: string;
    space: string;
    rpsid: string;
    expires: number;
}
export function delegator(s: AuthoritySnapshot, rpsid: string) { text(rpsid, 512); return (task: string, kb: string) => seal(s.realm, uuid(task), { task, kb, subject: s.subject, space: s.space, rpsid, expires: Math.floor(Date.now() / 1000) + 86400 }); }
export function delegation(realm: 'workforce' | 'customer', task: string, kb: string, cipher: string) { const d = open(realm, uuid(task), cipher) as Delegation; if (d.task !== task || d.kb !== uuid(kb) || !d.subject || !d.space || typeof d.rpsid !== 'string' || d.rpsid.length < 16 || !Number.isSafeInteger(d.expires) || d.expires <= Date.now() / 1000 || d.expires > Date.now() / 1000 + 86400)
    throw Error('core_delegation_expired'); return d; }
