import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import type { GoalBody } from '@/lib/api-contract';
import { executeApi } from '@/lib/server/api/execute';
import { createGoalRequest, listGoalsRequest, updateGoalRequest } from '@/lib/server/api/goals';
import { planRequest } from '@/lib/server/api/plan';
import { updateProfileRequest } from '@/lib/server/api/profile';
import type { ApiContext } from '@/lib/server/api/context';
import type { Database, Queryable } from '@/lib/server/database';
import { schemaSql } from '@/lib/server/schema';
import {
  consumeMutationLimit,
  getMutationClientIp,
  mutationRatePolicy,
  type RateLimitEnvironment,
} from '@/lib/server/rate-limit';
import { createTestDatabase, createUser, jsonRequest, type TestDatabase } from './support/database';

let db: TestDatabase;
let alice: ApiContext;
let bob: ApiContext;
const environment: RateLimitEnvironment = {
  vercel: true,
  production: true,
  secret: 'isolated-rate-limit-test-secret',
};
const request = (ip = '192.0.2.1', method = 'POST') =>
  jsonRequest('/api/goals', method, undefined, { 'x-vercel-forwarded-for': ip });
const consume = (userId = alice.userId!, ip = '192.0.2.1', storage: Queryable = db) =>
  consumeMutationLimit(storage, request(ip), userId, environment);
const allowed = async () => Response.json({ saved: true });

before(async () => {
  db = await createTestDatabase();
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.query('TRUNCATE users, mutation_rate_limits CASCADE');
  alice = { db, userId: await createUser(db, 'Alice') };
  bob = { db, userId: await createUser(db, 'Bob') };
});

async function exhaust(kind: 'user' | 'ip') {
  await db.query('UPDATE mutation_rate_limits SET attempts = $1 WHERE bucket_key LIKE $2', [
    kind === 'user' ? mutationRatePolicy.perUser : mutationRatePolicy.perIp,
    `${kind}:%`,
  ]);
}

test('the exact user allowance is shared across callers and IP changes cannot bypass it', async () => {
  const results = await Promise.all(
    Array.from({ length: mutationRatePolicy.perUser + 8 }, (_, index) => {
      const independentCaller: Queryable = { query: (sql, params) => db.query(sql, params) };
      return consume(alice.userId!, `192.0.2.${(index % 2) + 1}`, independentCaller);
    }),
  );
  assert.equal(results.filter((retry) => retry === 0).length, mutationRatePolicy.perUser);
  assert.equal(results.filter((retry) => retry > 0 && retry <= 60).length, 8);
  assert.equal(await consume(bob.userId!, '192.0.2.3'), 0);
});

test('the IP allowance spans users, while another IP and account remain available', async () => {
  for (let index = 0; index < mutationRatePolicy.perIp; index++) {
    assert.equal(await consume(`verified-session-user-${index}`), 0);
  }
  assert.ok((await consume(bob.userId!)) > 0);
  assert.equal(await consume(bob.userId!, '192.0.2.2'), 0);
});

test('denials do not slide the window, counters saturate, and expired limits reset', async () => {
  await consume();
  await exhaust('user');
  const beforeWindow = await db.query(
    'SELECT expires_at FROM mutation_rate_limits ORDER BY bucket_key',
  );
  for (let attempt = 0; attempt < 3; attempt++) assert.ok((await consume()) > 0);
  assert.deepEqual(
    (await db.query('SELECT expires_at FROM mutation_rate_limits ORDER BY bucket_key')).rows,
    beforeWindow.rows,
  );
  const saturated = await db.query<{ attempts: number }>(
    "SELECT attempts FROM mutation_rate_limits WHERE bucket_key LIKE 'user:%'",
  );
  assert.equal(saturated.rows[0].attempts, mutationRatePolicy.perUser + 1);
  await db.query(
    "UPDATE mutation_rate_limits SET expires_at = statement_timestamp() - interval '1 second'",
  );
  assert.equal(await consume(), 0);
  const reset = await db.query<{ attempts: number }>('SELECT attempts FROM mutation_rate_limits');
  assert.deepEqual(
    reset.rows.map((row) => row.attempts),
    [1, 1],
  );
});

test('Retry-After covers the longest exhausted dimension and responses reveal no identity or counts', async () => {
  await consume();
  await exhaust('user');
  await exhaust('ip');
  await db.query(`UPDATE mutation_rate_limits SET expires_at = statement_timestamp() +
    CASE WHEN bucket_key LIKE 'user:%' THEN interval '10 seconds' ELSE interval '40 seconds' END`);
  const response = await executeApi(request(), alice, allowed, environment);
  assert.equal(response.status, 429);
  const seconds = Number(response.headers.get('retry-after'));
  assert.ok(seconds >= 39 && seconds <= 40);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    error: { code: 'rate_limited', message: `Too many requests. Try again in ${seconds} seconds.` },
  });
});

test('only trusted Vercel ingress supplies IPs; local headers cannot select a bucket', () => {
  for (const ip of ['', 'unknown', '192.0.2.1, 192.0.2.2', '192.0.2.1:123', 'fe80::1%eth0']) {
    assert.throws(() => getMutationClientIp(request(ip), environment));
  }
  assert.throws(() =>
    getMutationClientIp(
      jsonRequest(
        '/api/goals',
        'POST',
        {},
        {
          'x-forwarded-for': '192.0.2.1',
          'x-real-ip': '192.0.2.1',
        },
      ),
      environment,
    ),
  );
  assert.throws(() => getMutationClientIp(request(), { ...environment, vercel: false }));
  const local = { ...environment, vercel: false, production: false };
  assert.equal(getMutationClientIp(request('192.0.2.1'), local), 'local-development');
  assert.equal(getMutationClientIp(request('192.0.2.2'), local), 'local-development');
  assert.equal(
    getMutationClientIp(request('2001:0DB8:0000:0:0:0:0:1'), environment),
    '2001:db8::1',
  );
  assert.equal(getMutationClientIp(request('::ffff:192.0.2.1'), environment), '192.0.2.1');
  assert.equal(getMutationClientIp(request('::ffff:c000:201'), environment), '192.0.2.1');
});

test('canonical addresses share counters and stored keys contain no raw IP or user identity', async () => {
  await consume(alice.userId!, '192.0.2.1');
  await consume(alice.userId!, '::ffff:c000:201');
  const { rows } = await db.query<{ bucket_key: string; attempts: number }>(
    'SELECT bucket_key, attempts FROM mutation_rate_limits',
  );
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.match(row.bucket_key, /^(user|ip):[a-f0-9]{64}$/);
    assert.equal(row.attempts, 2);
    assert.ok(!row.bucket_key.includes(alice.userId!));
    assert.ok(!row.bucket_key.includes('192.0.2.1'));
  }
});

test('unauthenticated and cross-origin attempts are rejected before accessing limiter storage', async () => {
  const unavailableContext = (userId: string | null): ApiContext => ({
    userId,
    get db(): Database {
      throw new Error('Storage must not be accessed');
    },
  });
  const notCalled = async () => {
    throw new Error('Handler must not be called');
  };
  assert.equal(
    (await executeApi(request(), unavailableContext(null), notCalled, environment)).status,
    401,
  );
  assert.equal(
    (
      await executeApi(
        jsonRequest(
          '/api/goals',
          'POST',
          {},
          {
            origin: 'https://foreign.example',
          },
        ),
        unavailableContext(alice.userId),
        notCalled,
        environment,
      )
    ).status,
    403,
  );
});

test('reads remain available when mutation quota is exhausted', async () => {
  await consume();
  await exhaust('user');
  const response = await executeApi(
    request('192.0.2.1', 'GET'),
    alice,
    listGoalsRequest,
    environment,
  );
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).goals, []);
});

test('an allowed request still enforces ownership and does not reveal a foreign goal', async () => {
  const created = await createGoalRequest(
    jsonRequest('/api/goals', 'POST', { title: 'Private' }),
    alice,
  );
  const goal = ((await created.json()) as GoalBody).goal;
  const response = await executeApi(
    jsonRequest(
      `/api/goals/${goal.id}`,
      'PUT',
      { title: 'Changed', revision: goal.revision },
      {
        'x-vercel-forwarded-for': '192.0.2.1',
      },
    ),
    bob,
    (req, ctx) => updateGoalRequest(req, ctx, goal.id),
    environment,
  );
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { code: 'not_found', message: 'This item was not found.' },
  });
  assert.equal(
    (await db.query<{ title: string }>('SELECT title FROM goals WHERE id = $1', [goal.id])).rows[0]
      .title,
    'Private',
  );
});

test('a failure in the second bucket rolls back both counter changes', async () => {
  await db.query(`CREATE FUNCTION reject_user_bucket() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.bucket_key LIKE 'user:%' THEN RAISE EXCEPTION 'Injected failure'; END IF;
      RETURN NEW;
    END; $$`);
  await db.query(`CREATE TRIGGER reject_user_bucket BEFORE INSERT ON mutation_rate_limits
    FOR EACH ROW EXECUTE FUNCTION reject_user_bucket()`);
  try {
    await assert.rejects(consume(), /Injected failure/);
    assert.deepEqual((await db.query('SELECT * FROM mutation_rate_limits')).rows, []);
  } finally {
    await db.query('DROP TRIGGER reject_user_bucket ON mutation_rate_limits');
    await db.query('DROP FUNCTION reject_user_bucket()');
  }
});

test('the guard preserves validation and rejects limited writes before changing any user data', async () => {
  const createRequest = jsonRequest(
    '/api/goals',
    'POST',
    { title: 'Saved goal' },
    {
      'x-vercel-forwarded-for': '192.0.2.1',
    },
  );
  const created = await executeApi(createRequest, alice, createGoalRequest, environment);
  assert.equal(created.status, 201);
  const goal = ((await created.json()) as GoalBody).goal;
  const invalid = await executeApi(
    jsonRequest(
      '/api/goals',
      'POST',
      { title: '' },
      {
        'x-vercel-forwarded-for': '192.0.2.1',
      },
    ),
    alice,
    createGoalRequest,
    environment,
  );
  assert.equal(invalid.status, 422);
  await exhaust('user');
  const userBefore = (await db.query('SELECT * FROM users ORDER BY id')).rows;
  const goalsBefore = (await db.query('SELECT * FROM goals ORDER BY id')).rows;
  const mutations = [
    { method: 'POST', handler: createGoalRequest },
    { method: 'PUT', handler: updateProfileRequest },
    {
      method: 'PUT',
      handler: (req: Request, ctx: ApiContext) => updateGoalRequest(req, ctx, goal.id),
    },
    {
      method: 'PATCH',
      handler: (req: Request, ctx: ApiContext) => planRequest(req, ctx, goal.id, 'tasks', goal.id),
    },
    {
      method: 'DELETE',
      handler: (req: Request, ctx: ApiContext) =>
        planRequest(req, ctx, goal.id, 'milestones', goal.id),
    },
  ];
  for (const { method, handler } of mutations) {
    const response = await executeApi(request('192.0.2.1', method), alice, handler, environment);
    assert.equal(response.status, 429);
  }
  assert.deepEqual((await db.query('SELECT * FROM users ORDER BY id')).rows, userBefore);
  assert.deepEqual((await db.query('SELECT * FROM goals ORDER BY id')).rows, goalsBefore);
  assert.deepEqual((await db.query('SELECT * FROM tasks')).rows, []);
  assert.deepEqual((await db.query('SELECT * FROM milestones')).rows, []);
});

test('storage and ingress failures fail closed without exposing secrets or running the handler', async (t) => {
  const log = t.mock.method(console, 'error', () => undefined);
  let called = false;
  const handler = async () => {
    called = true;
    return allowed();
  };
  const brokenDb: Database = {
    ...db,
    query: async () => {
      throw new Error('private database detail');
    },
  };
  for (const [context, config, req] of [
    [{ ...alice, db: brokenDb }, environment, request()],
    [alice, { ...environment, secret: undefined }, request()],
    [alice, { ...environment, vercel: false }, request()],
    [alice, environment, request('invalid')],
  ] as const) {
    const response = await executeApi(req, context, handler, config);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {
      error: {
        code: 'service_unavailable',
        message: 'Unable to save right now. Please try again later.',
      },
    });
  }
  assert.equal(called, false);
  assert.ok(
    log.mock.calls.every(
      (call) => !JSON.stringify(call.arguments).includes('private database detail'),
    ),
  );
});

test('cleanup is bounded and does not delete active or recently expired buckets', async () => {
  await db.query(`INSERT INTO mutation_rate_limits (bucket_key, attempts, expires_at)
    SELECT 'old:' || n, 1, statement_timestamp() - interval '2 days' FROM generate_series(1, 105) n`);
  await db.query(`INSERT INTO mutation_rate_limits (bucket_key, attempts, expires_at)
    VALUES ('recent', 1, statement_timestamp() - interval '1 hour')`);
  await consume();
  const old = await db.query<{ count: number }>(
    "SELECT count(*)::int AS count FROM mutation_rate_limits WHERE bucket_key LIKE 'old:%'",
  );
  assert.equal(old.rows[0].count, 5);
  assert.equal(
    (await db.query("SELECT * FROM mutation_rate_limits WHERE bucket_key = 'recent'")).rows.length,
    1,
  );
  await consume();
  assert.equal((await db.query('SELECT * FROM mutation_rate_limits')).rows.length, 3);
});

test('reapplying the schema preserves existing records and limiter counters', async () => {
  const migrationDb = new PGlite();
  try {
    await migrationDb.exec(schemaSql);
    const owner = await migrationDb.query<{ id: string }>(
      "INSERT INTO users (identity_reference, display_name) VALUES ('existing', 'Existing') RETURNING id",
    );
    await migrationDb.query('INSERT INTO goals (owner_id, title) VALUES ($1, $2)', [
      owner.rows[0].id,
      'Keep me',
    ]);
    await migrationDb.exec(
      "INSERT INTO mutation_rate_limits VALUES ('existing', 7, now() + interval '1 minute')",
    );
    const before = await migrationDb.query('SELECT * FROM goals');
    await migrationDb.exec(schemaSql);
    await migrationDb.exec(schemaSql);
    assert.deepEqual((await migrationDb.query('SELECT * FROM goals')).rows, before.rows);
    assert.equal(
      (await migrationDb.query<{ attempts: number }>('SELECT attempts FROM mutation_rate_limits'))
        .rows[0].attempts,
      7,
    );
  } finally {
    await migrationDb.close();
  }
});
