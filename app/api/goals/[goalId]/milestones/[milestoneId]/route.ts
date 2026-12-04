import { planRequest } from '@/lib/server/api/plan';
import { runApi } from '@/lib/server/api/run';

export async function GET(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/milestones/[milestoneId]'>,
) {
  const { goalId, milestoneId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'milestones', milestoneId));
}

export async function PATCH(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/milestones/[milestoneId]'>,
) {
  const { goalId, milestoneId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'milestones', milestoneId));
}

export async function DELETE(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/milestones/[milestoneId]'>,
) {
  const { goalId, milestoneId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'milestones', milestoneId));
}
