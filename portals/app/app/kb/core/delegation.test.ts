import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { seal, open, delegator, delegation } from './delegation';
import type { AuthoritySnapshot } from './contract';
test('unified delegation binds realm, task, source scope and expiry without exposing RP credential', () => { const old = process.env.OIDC_CLIENT_SECRET, ops = process.env.KARDA_OPS_CLIENT_SECRET; process.env.OIDC_CLIENT_SECRET = 'fixture-customer-32-character-secret'; process.env.KARDA_OPS_CLIENT_SECRET = 'fixture-workforce-32-character-secret'; try {
    const s = { realm: 'customer', subject: 'usr_' + randomUUID(), space: randomUUID() } as AuthoritySnapshot, kb = randomUUID(), task = randomUUID(), rpsid = 'fixture-opaque-rp-session-reference';
    const cipher = delegator(s, rpsid)(task, kb);
    assert.ok(!cipher.includes(rpsid));
    assert.equal(delegation('customer', task, kb, cipher).rpsid, rpsid);
    assert.throws(() => delegation('workforce', task, kb, cipher));
    assert.throws(() => delegation('customer', randomUUID(), kb, cipher));
    assert.throws(() => delegation('customer', task, randomUUID(), cipher));
    const expired = seal('customer', task, { task, kb, subject: s.subject, space: s.space, rpsid, expires: 0 });
    assert.throws(() => delegation('customer', task, kb, expired), /expired/);
    const secret = seal('customer', 'connection:' + kb, 'fixture-private-api-key');
    assert.equal(open('customer', 'connection:' + kb, secret), 'fixture-private-api-key');
    assert.throws(() => open('customer', 'connection:' + randomUUID(), secret));
}
finally {
    if (old === undefined)
        delete process.env.OIDC_CLIENT_SECRET;
    else
        process.env.OIDC_CLIENT_SECRET = old;
    if (ops === undefined)
        delete process.env.KARDA_OPS_CLIENT_SECRET;
    else
        process.env.KARDA_OPS_CLIENT_SECRET = ops;
} });
