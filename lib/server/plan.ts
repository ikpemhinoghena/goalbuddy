import 'server-only';
import type { Goal, Milestone, Task } from '@/lib/models';
import { isUuid, type FieldErrors } from '@/lib/validation/fields';
import type { PlanCreateInput, PlanKind, PlanPatchInput } from '@/lib/validation/plan';
import type { Database, Queryable } from './database';
import { getGoal } from './goals';

export type PlanItem = Milestone | Task;
export type GoalPlan = { goal: Goal; milestones: Milestone[]; tasks: Task[] };
type PlanRow = {
  id: string;
  goal_id: string;
  title: string;
  description: string;
  deadline: string | null;
  revision: number;
  created_at: Date;
  updated_at: Date;
  milestone_id?: string | null;
  completed?: boolean;
  completed_at?: Date | null;
};
type Result =
  | { status: 'saved'; item: PlanItem }
  | { status: 'deleted' }
  | { status: 'not_found' }
  | { status: 'conflict' }
  | { status: 'invalid'; errors: FieldErrors };
const columns =
  'id, goal_id, title, description, deadline::text AS deadline, revision, created_at, updated_at';
const tableNames = { milestones: 'milestones', tasks: 'tasks' } as const;

function toMilestone(row: PlanRow): Milestone {
  return {
    id: row.id,
    goalId: row.goal_id,
    title: row.title,
    description: row.description,
    deadline: row.deadline,
    revision: row.revision,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function toTask(row: PlanRow): Task {
  const base = { ...toMilestone(row), milestoneId: row.milestone_id ?? null };
  return row.completed && row.completed_at
    ? { ...base, completed: true, completedAt: row.completed_at.toISOString() }
    : { ...base, completed: false, completedAt: null };
}

async function lockGoal(db: Queryable, ownerId: string, goalId: string, write: boolean) {
  if (!isUuid(goalId)) return null;
  const { rows } = await db.query<{ target_date: string | null }>(
    `SELECT target_date::text FROM goals WHERE id = $1 AND owner_id = $2 FOR ${write ? 'UPDATE' : 'SHARE'}`,
    [goalId, ownerId],
  );
  return rows[0] ?? null;
}

async function readItems(db: Queryable, goalId: string, kind: PlanKind): Promise<PlanRow[]> {
  const extra = kind === 'tasks' ? ', milestone_id, completed, completed_at' : '';
  const { rows } = await db.query<PlanRow>(
    `SELECT ${columns}${extra} FROM ${tableNames[kind]} WHERE goal_id = $1 ORDER BY created_at, id`,
    [goalId],
  );
  return rows;
}

export async function getGoalPlan(
  db: Database,
  ownerId: string,
  goalId: string,
): Promise<GoalPlan | null> {
  return db.transaction(async (tx) => {
    if (!(await lockGoal(tx, ownerId, goalId, false))) return null;
    const goal = await getGoal(tx, ownerId, goalId);
    if (!goal) return null;
    return {
      goal,
      milestones: (await readItems(tx, goalId, 'milestones')).map(toMilestone),
      tasks: (await readItems(tx, goalId, 'tasks')).map(toTask),
    };
  });
}

export async function getPlanItem(
  db: Queryable,
  ownerId: string,
  goalId: string,
  kind: PlanKind,
  itemId: string,
): Promise<PlanItem | null> {
  if (!isUuid(goalId) || !isUuid(itemId)) return null;
  const { rows } = await db.query<PlanRow>(
    `SELECT item.*, item.deadline::text AS deadline FROM ${tableNames[kind]} item JOIN goals g ON g.id = item.goal_id WHERE item.id = $1 AND item.goal_id = $2 AND g.owner_id = $3`,
    [itemId, goalId, ownerId],
  );
  return rows[0] ? (kind === 'tasks' ? toTask(rows[0]) : toMilestone(rows[0])) : null;
}

async function validateDeadlines(
  tx: Queryable,
  goalId: string,
  goalDate: string | null,
  kind: PlanKind,
  fields: PlanCreateInput,
  itemId?: string,
): Promise<Result | null> {
  if (goalDate && fields.deadline && fields.deadline > goalDate)
    return {
      status: 'invalid',
      errors: { deadline: 'The deadline cannot be after the goal target date.' },
    };
  if (kind === 'tasks' && fields.milestoneId) {
    const { rows } = await tx.query<{ deadline: string | null }>(
      'SELECT deadline::text FROM milestones WHERE id = $1 AND goal_id = $2',
      [fields.milestoneId, goalId],
    );
    if (!rows[0]) return { status: 'not_found' };
    if (fields.deadline && rows[0].deadline && fields.deadline > rows[0].deadline)
      return {
        status: 'invalid',
        errors: { deadline: 'The deadline cannot be after the milestone deadline.' },
      };
  }
  if (kind === 'milestones' && itemId && fields.deadline) {
    const { rows } = await tx.query<{ late: boolean }>(
      'SELECT EXISTS (SELECT 1 FROM tasks WHERE goal_id = $1 AND milestone_id = $2 AND deadline > $3::date) AS late',
      [goalId, itemId, fields.deadline],
    );
    if (rows[0].late)
      return {
        status: 'invalid',
        errors: { deadline: 'The deadline cannot be earlier than its task deadlines.' },
      };
  }
  return null;
}

async function touchParents(
  tx: Queryable,
  goalId: string,
  milestoneIds: (string | null | undefined)[],
) {
  await tx.query(
    "UPDATE goals SET revision = revision + 1, updated_at = date_trunc('milliseconds', now()) WHERE id = $1",
    [goalId],
  );
  for (const id of new Set(milestoneIds.filter((id): id is string => Boolean(id)))) {
    await tx.query(
      "UPDATE milestones SET revision = revision + 1, updated_at = date_trunc('milliseconds', now()) WHERE id = $1 AND goal_id = $2",
      [id, goalId],
    );
  }
}

export async function createPlanItem(
  db: Database,
  ownerId: string,
  goalId: string,
  kind: PlanKind,
  input: PlanCreateInput,
): Promise<Result> {
  return db.transaction(async (tx) => {
    const goal = await lockGoal(tx, ownerId, goalId, true);
    if (!goal) return { status: 'not_found' };
    const invalid = await validateDeadlines(tx, goalId, goal.target_date, kind, input);
    if (invalid) return invalid;
    const params: unknown[] = [goalId, input.title, input.description, input.deadline];
    if (kind === 'tasks') params.push(input.milestoneId ?? null);
    const { rows } = await tx.query<PlanRow>(
      `INSERT INTO ${tableNames[kind]} (goal_id, title, description, deadline${kind === 'tasks' ? ', milestone_id' : ''}) VALUES ($1, $2, $3, $4::date${kind === 'tasks' ? ', $5' : ''}) RETURNING *, deadline::text AS deadline`,
      params,
    );
    await touchParents(tx, goalId, kind === 'tasks' ? [input.milestoneId] : []);
    return { status: 'saved', item: kind === 'tasks' ? toTask(rows[0]) : toMilestone(rows[0]) };
  });
}

export async function updatePlanItem(
  db: Database,
  ownerId: string,
  goalId: string,
  kind: PlanKind,
  itemId: string,
  input: PlanPatchInput,
): Promise<Result> {
  return db.transaction(async (tx) => {
    const goal = await lockGoal(tx, ownerId, goalId, true);
    if (!goal) return { status: 'not_found' };
    const current = await getPlanItem(tx, ownerId, goalId, kind, itemId);
    if (!current) return { status: 'not_found' };
    if (current.revision !== input.revision) return { status: 'conflict' };
    const fields = { ...current, ...input };
    const invalid = await validateDeadlines(tx, goalId, goal.target_date, kind, fields, itemId);
    if (invalid) return invalid;
    const params: unknown[] = [itemId, goalId, fields.title, fields.description, fields.deadline];
    let extra = '';
    if (kind === 'tasks' && 'completed' in current) {
      params.push(
        input.milestoneId === undefined ? current.milestoneId : input.milestoneId,
        input.completed ?? current.completed,
      );
      extra =
        ", milestone_id = $6, completed = $7, completed_at = CASE WHEN $7 THEN COALESCE(completed_at, date_trunc('milliseconds', now())) ELSE NULL END";
    }
    const { rows } = await tx.query<PlanRow>(
      `UPDATE ${tableNames[kind]} SET title = $3, description = $4, deadline = $5::date, revision = revision + 1, updated_at = date_trunc('milliseconds', now())${extra} WHERE id = $1 AND goal_id = $2 RETURNING *, deadline::text AS deadline`,
      params,
    );
    await touchParents(
      tx,
      goalId,
      'milestoneId' in current ? [current.milestoneId, fields.milestoneId] : [],
    );
    return { status: 'saved', item: kind === 'tasks' ? toTask(rows[0]) : toMilestone(rows[0]) };
  });
}

export async function deletePlanItem(
  db: Database,
  ownerId: string,
  goalId: string,
  kind: PlanKind,
  itemId: string,
  revision: number,
): Promise<Result> {
  return db.transaction(async (tx) => {
    if (!(await lockGoal(tx, ownerId, goalId, true))) return { status: 'not_found' };
    const current = await getPlanItem(tx, ownerId, goalId, kind, itemId);
    if (!current) return { status: 'not_found' };
    if (current.revision !== revision) return { status: 'conflict' };
    await tx.query(`DELETE FROM ${tableNames[kind]} WHERE id = $1 AND goal_id = $2`, [
      itemId,
      goalId,
    ]);
    await touchParents(tx, goalId, 'milestoneId' in current ? [current.milestoneId] : []);
    return { status: 'deleted' };
  });
}
