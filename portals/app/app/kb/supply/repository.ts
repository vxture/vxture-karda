import type { Pool, PoolClient } from 'pg';
import { corePool } from '../core/repository';
import { consumerKey, type ConsumerActor, type Consumer } from './contract';
import { fingerprint } from '../core/contract';
export async function consumerTx<T>(actor: ConsumerActor, work: (db: PoolClient, c: Consumer) => Promise<T>, pool: Pool = corePool()): Promise<T> {
    const c = await actor.resolve();
    if (!c.principal || !c.product || !c.home || !['customer', 'workforce', 'obo', 'service'].includes(c.mode))
        throw Error('supply_unauthenticated');
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        await db.query("SELECT set_config('karda.core_scope',$1,true)", [JSON.stringify({ consumer: consumerKey(c), principal: c.principal, product: c.product, tenant: c.tenant, workspace: c.workspace, home: c.home, space: c.home, create: c.manage === true })]);
        const value = await work(db, c);
        if (fingerprint({ ...c, privateActor: undefined }) !== fingerprint({ ...await actor.resolve(), privateActor: undefined }))
            throw Error('supply_authorization_changed');
        await db.query('COMMIT');
        return value;
    }
    catch (e) {
        await db.query('ROLLBACK');
        throw e;
    }
    finally {
        db.release();
    }
}
