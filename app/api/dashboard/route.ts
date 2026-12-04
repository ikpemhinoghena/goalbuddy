import { dashboardRequest } from '@/lib/server/api/dashboard';
import { runApi } from '@/lib/server/api/run';

export function GET(request: Request) {
  return runApi(request, dashboardRequest);
}
