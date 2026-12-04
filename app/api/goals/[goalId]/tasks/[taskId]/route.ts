import { planRequest } from '@/lib/server/api/plan';
import { runApi } from '@/lib/server/api/run';

export async function GET(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/tasks/[taskId]'>,
) {
  const { goalId, taskId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'tasks', taskId));
}

export async function PATCH(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/tasks/[taskId]'>,
) {
  const { goalId, taskId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'tasks', taskId));
}

export async function DELETE(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/tasks/[taskId]'>,
) {
  const { goalId, taskId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'tasks', taskId));
}
