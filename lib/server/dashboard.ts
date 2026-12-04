import 'server-only';
import type { ProgressSummary } from '@/lib/models';
import { localDate, progressFromCounts } from '@/lib/progress';
import type { Queryable } from './database';

export type GoalSummary = {
  id: string;
  title: string;
  targetDate: string | null;
  progress: ProgressSummary;
  overdueTasks: number;
};
export type WorkspaceSummary = {
  goals: GoalSummary[];
  progress: ProgressSummary;
  overdueTasks: number;
};

export async function getWorkspace(
  db: Queryable,
  ownerId: string,
  timezone: string,
  now = new Date(),
): Promise<WorkspaceSummary> {
  const { rows } = await db.query<{
    id: string;
    title: string;
    target_date: string | null;
    total: number;
    completed: number;
    overdue: number;
  }>(
    `SELECT g.id, g.title, g.target_date::text, count(t.id)::int AS total,
      count(t.id) FILTER (WHERE t.completed)::int AS completed,
      count(t.id) FILTER (WHERE NOT t.completed AND t.deadline < $2::date)::int AS overdue
     FROM goals g LEFT JOIN tasks t ON t.goal_id = g.id WHERE g.owner_id = $1
     GROUP BY g.id ORDER BY g.created_at DESC, g.id DESC`,
    [ownerId, localDate(timezone, now)],
  );
  const goals = rows.map((row) => ({
    id: row.id,
    title: row.title,
    targetDate: row.target_date,
    progress: progressFromCounts(row.total, row.completed),
    overdueTasks: row.overdue,
  }));
  return {
    goals,
    progress: progressFromCounts(
      rows.reduce((sum, row) => sum + row.total, 0),
      rows.reduce((sum, row) => sum + row.completed, 0),
    ),
    overdueTasks: rows.reduce((sum, row) => sum + row.overdue, 0),
  };
}
