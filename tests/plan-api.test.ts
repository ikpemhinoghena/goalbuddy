import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import type { Milestone, Task } from '@/lib/models';
import { planRequest } from '@/lib/server/api/plan';
import { dashboardRequest } from '@/lib/server/api/dashboard';
import type { ApiContext } from '@/lib/server/api/context';
import type { Database } from '@/lib/server/database';
import { createGoal, getGoal, updateGoal } from '@/lib/server/goals';
import { getGoalPlan, getPlanItem } from '@/lib/server/plan';
import { getWorkspace } from '@/lib/server/dashboard';
import { isOverdue, localDate, summarizeProgress } from '@/lib/progress';
import type { PlanKind } from '@/lib/validation/plan';
import { createTestDatabase, createUser, jsonRequest, type TestDatabase } from './support/database';

let db: TestDatabase;
let alice: ApiContext & { userId: string };
let bob: ApiContext & { userId: string };
let goalId: string;
before(async () => {
  db = await createTestDatabase();
});
after(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.query('TRUNCATE users CASCADE');
  alice = { db, userId: await createUser(db, 'Alice') };
  bob = { db, userId: await createUser(db, 'Bob') };
  goalId = (
    await createGoal(db, alice.userId, {
      title: 'Learn',
      description: '',
      targetDate: '2027-12-31',
    })
  ).id;
});

async function request(
  kind: PlanKind,
  method: string,
  body?: unknown,
  id?: string,
  context: ApiContext = alice,
  parent = goalId,
) {
  return planRequest(
    jsonRequest(`/api/goals/${parent}/${kind}${id ? `/${id}` : ''}`, method, body),
    context,
    parent,
    kind,
    id,
  );
}

async function create(kind: PlanKind, body: Record<string, unknown> = {}) {
  const response = await request(kind, 'POST', { title: 'Next step', ...body });
  assert.equal(response.status, 201, await response.clone().text());
  return (await response.json())[kind === 'tasks' ? 'task' : 'milestone'] as Milestone | Task;
}

function failingDatabase(): Database {
  return {
    query: db.query,
    transaction: (work) =>
      db.transaction((tx) =>
        work({
          async query<R extends Record<string, unknown>>(sql: string, params?: unknown[]) {
            if (sql.startsWith('UPDATE goals')) throw new Error('Injected failure');
            return tx.query<R>(sql, params);
          },
        }),
      ),
  };
}

for (const kind of ['milestones', 'tasks'] as const) {
  describe(`${kind} API`, () => {
    test('creates, lists, reads, patches and deletes persistent owned records', async () => {
      const item = await create(kind, { title: '  One step  ', deadline: '2020-01-01' });
      assert.equal(item.title, 'One step');
      assert.equal(item.revision, 1);
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 2);
      const list = await request(kind, 'GET');
      assert.equal(list.headers.get('cache-control'), 'no-store');
      assert.equal((await list.json())[kind][0].id, item.id);
      assert.equal((await request(kind, 'GET', undefined, item.id)).status, 200);
      const edit = await request(kind, 'PATCH', { title: 'Edited', revision: 1 }, item.id);
      assert.equal(edit.status, 200);
      const saved = await getPlanItem(db, alice.userId, goalId, kind, item.id);
      assert.equal(saved?.title, 'Edited');
      assert.equal(saved?.deadline, '2020-01-01');
      assert.equal((await request(kind, 'DELETE', { revision: 2 }, item.id)).status, 204);
      assert.equal((await request(kind, 'GET', undefined, item.id)).status, 404);
      assert.equal((await request(kind, 'DELETE', { revision: 2 }, item.id)).status, 404);
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 4);
    });

    test('rejects anonymous access, cross-account access and mismatched parents', async () => {
      const item = await create(kind);
      const second = await createGoal(db, alice.userId, {
        title: 'Other',
        description: '',
        targetDate: null,
      });
      const missing = '00000000-0000-4000-8000-000000000000';
      const absent = await request(kind, 'GET', undefined, missing);
      const expected = await absent.text();
      for (const [method, id, body] of [
        ['GET', undefined, undefined],
        ['GET', item.id, undefined],
        ['POST', undefined, { title: 'Foreign' }],
        ['PATCH', item.id, { title: 'Changed', revision: 1 }],
        ['DELETE', item.id, { revision: 1 }],
      ] as const) {
        assert.equal((await request(kind, method, body, id, { db, userId: null })).status, 401);
        const foreign = await request(kind, method, body, id, bob);
        assert.equal(foreign.status, 404);
        assert.equal(await foreign.text(), expected);
      }
      assert.equal((await request(kind, 'GET', undefined, item.id, alice, second.id)).status, 404);
      assert.equal(await (await request(kind, 'GET', undefined, 'bad-id')).text(), expected);
      assert.equal(
        (await getPlanItem(db, alice.userId, goalId, kind, item.id))?.title,
        'Next step',
      );
      assert.equal(await getGoalPlan(db, bob.userId, goalId), null);
    });

    test('rejects all cross-origin mutations without writes', async () => {
      const item = await create(kind);
      for (const method of ['POST', 'PATCH', 'DELETE']) {
        const response = await planRequest(
          jsonRequest(
            `/api/goals/${goalId}/${kind}`,
            method,
            { title: 'Attack', revision: 1 },
            { origin: 'https://foreign.example' },
          ),
          alice,
          goalId,
          kind,
          method === 'POST' ? undefined : item.id,
        );
        assert.equal(response.status, 403);
      }
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 2);
    });

    test('rejects malformed, oversized, non-JSON, unknown and invalid fields', async () => {
      for (const body of [
        { title: '' },
        { title: 'a'.repeat(121) },
        { title: 'x', description: 'a'.repeat(5001) },
        { title: 'x', deadline: '2027-02-29' },
        { title: 'x', ownerId: alice.userId },
        { title: 'x', goalId },
        { title: 'x', completed: true },
      ]) {
        assert.equal((await request(kind, 'POST', body)).status, 422);
      }
      for (const [body, contentType, status] of [
        ['{', 'application/json', 400],
        ['x', 'text/plain', 415],
        ['a'.repeat(65537), 'application/json', 413],
      ] as const) {
        const raw = new Request(`http://localhost:3000/api/goals/${goalId}/${kind}`, {
          method: 'POST',
          headers: { origin: 'http://localhost:3000', 'content-type': contentType },
          body,
        });
        assert.equal((await planRequest(raw, alice, goalId, kind)).status, status);
      }
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 1);
    });

    test('serializes competing edits and rejects stale edits and deletes', async () => {
      const item = await create(kind);
      const results = await Promise.all([
        request(kind, 'PATCH', { title: 'First', revision: 1 }, item.id),
        request(kind, 'PATCH', { title: 'Second', revision: 1 }, item.id),
      ]);
      assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
      assert.equal((await request(kind, 'DELETE', { revision: 1 }, item.id)).status, 409);
      assert.equal((await getPlanItem(db, alice.userId, goalId, kind, item.id))?.revision, 2);
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 3);
    });

    test('rolls back creation and deletion when updating the goal fails', async () => {
      const item = await create(kind);
      const failing = failingDatabase();
      const context = { ...alice, db: failing };
      await assert.rejects(
        request(kind, 'POST', { title: 'Rolled back' }, undefined, context),
        /Injected failure/,
      );
      await assert.rejects(
        request(kind, 'DELETE', { revision: item.revision }, item.id, context),
        /Injected failure/,
      );
      assert.equal((await getGoalPlan(db, alice.userId, goalId))?.[kind].length, 1);
      assert.equal((await getGoal(db, alice.userId, goalId))?.revision, 2);
    });
  });
}

test('deadline changes and reassignments preserve parent consistency atomically', async () => {
  const first = await create('milestones', { deadline: '2027-05-10' });
  const second = await create('milestones', { deadline: '2027-01-01' });
  const task = await create('tasks', { milestoneId: first.id, deadline: '2027-05-01' });
  assert.equal(
    (await request('tasks', 'POST', { title: 'Late', deadline: '2028-01-01' })).status,
    422,
  );
  assert.equal(
    (await request('tasks', 'PATCH', { revision: 1, milestoneId: second.id }, task.id)).status,
    422,
  );
  const current = await getPlanItem(db, alice.userId, goalId, 'milestones', first.id);
  assert.equal(
    (
      await request(
        'milestones',
        'PATCH',
        { revision: current?.revision, deadline: '2027-04-01' },
        first.id,
      )
    ).status,
    422,
  );
  const goal = await getGoal(db, alice.userId, goalId);
  assert.ok(goal);
  assert.equal(
    (
      await updateGoal(
        db,
        alice.userId,
        goalId,
        { ...goal, targetDate: '2027-04-01' },
        goal.revision,
      )
    ).status,
    'invalid',
  );
  assert.equal(
    (
      await request(
        'tasks',
        'PATCH',
        { revision: 1, milestoneId: second.id, deadline: null },
        task.id,
      )
    ).status,
    200,
  );
  const moved = (await getPlanItem(db, alice.userId, goalId, 'tasks', task.id)) as Task;
  assert.equal(moved.milestoneId, second.id);
  assert.equal(moved.deadline, null);
});

test('cross-goal milestone assignment and client completion timestamps are rejected', async () => {
  const otherGoal = await createGoal(db, bob.userId, {
    title: 'Foreign',
    description: '',
    targetDate: null,
  });
  const response = await request(
    'milestones',
    'POST',
    { title: 'Foreign milestone' },
    undefined,
    bob,
    otherGoal.id,
  );
  const foreign = (await response.json()).milestone as Milestone;
  assert.equal(
    (await request('tasks', 'POST', { title: 'Wrong parent', milestoneId: foreign.id })).status,
    404,
  );
  const task = await create('tasks');
  assert.equal(
    (await request('tasks', 'PATCH', { revision: 1, milestoneId: foreign.id }, task.id)).status,
    404,
  );
  assert.equal(
    (
      await request(
        'tasks',
        'PATCH',
        { revision: 1, completedAt: new Date().toISOString() },
        task.id,
      )
    ).status,
    422,
  );
  assert.equal(
    (await request('tasks', 'PATCH', { revision: 1, completed: 'true' }, task.id)).status,
    422,
  );
});

test('completion is state-idempotent, reopening clears its time, and progress follows deletion', async () => {
  const first = (await create('tasks')) as Task;
  await create('tasks');
  await create('tasks');
  assert.equal(first.completed, false);
  assert.equal(first.completedAt, null);
  const completedResponse = await request(
    'tasks',
    'PATCH',
    { revision: 1, completed: true },
    first.id,
  );
  const completed = (await completedResponse.json()).task as Task;
  assert.ok(completed.completedAt);
  const repeated = await request('tasks', 'PATCH', { revision: 2, completed: true }, first.id);
  assert.equal(((await repeated.json()).task as Task).completedAt, completed.completedAt);
  let plan = await getGoalPlan(db, alice.userId, goalId);
  assert.deepEqual(summarizeProgress(plan!.tasks), {
    totalTasks: 3,
    completedTasks: 1,
    percentage: 33,
  });
  assert.equal(
    (await request('tasks', 'PATCH', { revision: 3, completed: false }, first.id)).status,
    200,
  );
  assert.equal(
    ((await getPlanItem(db, alice.userId, goalId, 'tasks', first.id)) as Task).completedAt,
    null,
  );
  plan = await getGoalPlan(db, alice.userId, goalId);
  for (const task of plan!.tasks)
    await request('tasks', 'DELETE', { revision: task.revision }, task.id);
  assert.deepEqual(summarizeProgress((await getGoalPlan(db, alice.userId, goalId))!.tasks), {
    totalTasks: 0,
    completedTasks: 0,
    percentage: 0,
  });
});

test('milestone deletion cascades only attached tasks and stale impact cannot delete new children', async () => {
  const milestone = await create('milestones');
  await create('tasks', { milestoneId: milestone.id });
  const direct = await create('tasks');
  assert.equal((await request('milestones', 'DELETE', { revision: 1 }, milestone.id)).status, 409);
  const current = await getPlanItem(db, alice.userId, goalId, 'milestones', milestone.id);
  const failing = failingDatabase();
  await assert.rejects(
    request('milestones', 'DELETE', { revision: current!.revision }, milestone.id, {
      ...alice,
      db: failing,
    }),
  );
  assert.equal((await getGoalPlan(db, alice.userId, goalId))?.tasks.length, 2);
  assert.equal(
    (await request('milestones', 'DELETE', { revision: current!.revision }, milestone.id)).status,
    204,
  );
  assert.deepEqual(
    (await getGoalPlan(db, alice.userId, goalId))?.tasks.map((task) => task.id),
    [direct.id],
  );
});

test('dashboard weights all owned tasks once, excludes foreign data and honors profile timezones', async () => {
  const m = await create('milestones');
  const first = await create('tasks', { milestoneId: m.id, deadline: '2026-12-02' });
  const second = await create('tasks', { deadline: '2026-12-03' });
  await create('tasks', { deadline: '2026-12-02' });
  await request('tasks', 'PATCH', { completed: true, revision: 1 }, first.id);
  await request('tasks', 'PATCH', { completed: true, revision: 1 }, second.id);
  const other = await createGoal(db, alice.userId, {
    title: 'Small goal',
    description: '',
    targetDate: null,
  });
  await request('tasks', 'POST', { title: 'Fourth' }, undefined, alice, other.id);
  await createGoal(db, bob.userId, { title: 'Never disclose', description: '', targetDate: null });
  const summary = await getWorkspace(
    db,
    alice.userId,
    'Africa/Lagos',
    new Date('2026-12-03T00:30:00Z'),
  );
  assert.equal(summary.goals.length, 2);
  assert.deepEqual(summary.progress, { totalTasks: 4, completedTasks: 2, percentage: 50 });
  assert.equal(summary.goals.find((goal) => goal.id === goalId)?.progress.percentage, 67);
  assert.equal(summary.overdueTasks, 1);
  assert.equal(
    (await dashboardRequest(jsonRequest('/api/dashboard', 'GET'), { db, userId: null })).status,
    401,
  );
  const response = await dashboardRequest(jsonRequest('/api/dashboard', 'GET'), alice);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.doesNotMatch(await response.text(), /Never disclose/);
});

test('progress and overdue boundaries cover empty, complete, reopen and date-only timezones', () => {
  assert.equal(summarizeProgress([]).percentage, 0);
  assert.equal(
    summarizeProgress([{ completed: true }, { completed: true }, { completed: false }]).percentage,
    67,
  );
  assert.equal(summarizeProgress([{ completed: true }]).percentage, 100);
  assert.equal(summarizeProgress([{ completed: false }]).percentage, 0);
  const now = new Date('2026-12-03T00:30:00Z');
  assert.equal(localDate('America/Los_Angeles', now), '2026-12-02');
  assert.equal(localDate('Africa/Lagos', now), '2026-12-03');
  assert.equal(
    isOverdue({ completed: false, deadline: '2026-12-02' }, localDate('America/Los_Angeles', now)),
    false,
  );
  assert.equal(
    isOverdue({ completed: false, deadline: '2026-12-02' }, localDate('Africa/Lagos', now)),
    true,
  );
  assert.equal(isOverdue({ completed: true, deadline: '2026-12-01' }, '2026-12-03'), false);
});
