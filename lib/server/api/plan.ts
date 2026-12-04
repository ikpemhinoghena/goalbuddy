import 'server-only';
import { summarizeProgress } from '@/lib/progress';
import { isUuid } from '@/lib/validation/fields';
import { validateGoalDelete } from '@/lib/validation/goal';
import { validatePlanCreate, validatePlanPatch, type PlanKind } from '@/lib/validation/plan';
import { readJsonBody } from '@/lib/validation/request';
import {
  bodyFailure,
  conflict,
  forbiddenOrigin,
  isSameOrigin,
  jsonResponse,
  notFound,
  unauthenticated,
  validationFailed,
} from '../http';
import { createPlanItem, deletePlanItem, getGoalPlan, getPlanItem, updatePlanItem } from '../plan';
import type { ApiContext } from './context';

export async function planRequest(
  request: Request,
  context: ApiContext,
  goalId: string,
  kind: PlanKind,
  itemId?: string,
): Promise<Response> {
  if (!context.userId) return unauthenticated();
  if (!isUuid(goalId) || (itemId !== undefined && !isUuid(itemId))) return notFound();
  const key = kind === 'milestones' ? 'milestone' : 'task';
  if (request.method === 'GET') {
    if (itemId) {
      const item = await getPlanItem(context.db, context.userId, goalId, kind, itemId);
      return item ? jsonResponse({ [key]: item }) : notFound();
    }
    const plan = await getGoalPlan(context.db, context.userId, goalId);
    if (!plan) return notFound();
    const query = new URL(request.url).searchParams;
    if (
      [...query.keys()].some((name) => name !== 'milestoneId') ||
      (kind === 'milestones' && query.size)
    )
      return validationFailed({ query: 'Unsupported list filter.' });
    const milestoneId = query.get('milestoneId');
    if (
      milestoneId !== null &&
      (!isUuid(milestoneId) || !plan.milestones.some((milestone) => milestone.id === milestoneId))
    )
      return notFound();
    return jsonResponse({
      [kind]:
        kind === 'tasks' && milestoneId
          ? plan.tasks.filter((task) => task.milestoneId === milestoneId)
          : plan[kind],
      progress: summarizeProgress(plan.tasks),
    });
  }
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const body = await readJsonBody(request);
  if (!body.ok) return bodyFailure(body);
  let result;
  if (request.method === 'POST' && !itemId) {
    const input = validatePlanCreate(body.value, kind);
    if (!input.ok) return validationFailed(input.errors);
    result = await createPlanItem(context.db, context.userId, goalId, kind, input.value);
  } else if (request.method === 'PATCH' && itemId) {
    const input = validatePlanPatch(body.value, kind);
    if (!input.ok) return validationFailed(input.errors);
    result = await updatePlanItem(context.db, context.userId, goalId, kind, itemId, input.value);
  } else if (request.method === 'DELETE' && itemId) {
    const input = validateGoalDelete(body.value);
    if (!input.ok) return validationFailed(input.errors);
    result = await deletePlanItem(
      context.db,
      context.userId,
      goalId,
      kind,
      itemId,
      input.value.revision,
    );
  } else {
    return new Response(null, { status: 405, headers: { 'Cache-Control': 'no-store' } });
  }
  switch (result.status) {
    case 'saved':
      return jsonResponse({ [key]: result.item }, request.method === 'POST' ? 201 : 200);
    case 'deleted':
      return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    case 'not_found':
      return notFound();
    case 'invalid':
      return validationFailed(result.errors);
    case 'conflict':
      return conflict(
        'This item or its tasks changed somewhere else. Reload to see the latest version before trying again.',
      );
  }
}
