import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { getSessionUserId } from '../current-user';
import { getDatabase } from '../database';
import { serverError } from '../http';
import type { ApiContext } from './context';
import { executeApi } from './execute';

export async function runApi(
  request: Request,
  handler: (request: Request, context: ApiContext) => Promise<Response>,
): Promise<Response> {
  try {
    const userId = await getSessionUserId();
    const context: ApiContext = {
      userId,
      get db() {
        return getDatabase();
      },
    };
    return await executeApi(request, context, handler);
  } catch (error) {
    unstable_rethrow(error);
    console.error('GoalBuddy API request failed:', error instanceof Error ? error.name : 'Unknown');
    return serverError();
  }
}
