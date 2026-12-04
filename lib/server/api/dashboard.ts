import 'server-only';
import { getWorkspace } from '../dashboard';
import { jsonResponse, unauthenticated } from '../http';
import { getUser } from '../users';
import type { ApiContext } from './context';

export async function dashboardRequest(_request: Request, context: ApiContext): Promise<Response> {
  if (!context.userId) return unauthenticated();
  const user = await getUser(context.db, context.userId);
  return user
    ? jsonResponse(await getWorkspace(context.db, user.id, user.timezone))
    : unauthenticated();
}
