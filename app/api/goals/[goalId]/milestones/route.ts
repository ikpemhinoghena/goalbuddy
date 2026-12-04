import { planRequest } from '@/lib/server/api/plan';
import { runApi } from '@/lib/server/api/run';

export async function GET(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/milestones'>,
) {
  const { goalId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'milestones'));
}

export async function POST(
  request: Request,
  context: RouteContext<'/api/goals/[goalId]/milestones'>,
) {
  const { goalId } = await context.params;
  return runApi(request, (req, api) => planRequest(req, api, goalId, 'milestones'));
}
