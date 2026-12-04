import type { ProgressSummary, Task } from './models';

export function summarizeProgress(tasks: Pick<Task, 'completed'>[]): ProgressSummary {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.completed).length;
  return progressFromCounts(totalTasks, completedTasks);
}

export function progressFromCounts(totalTasks: number, completedTasks: number): ProgressSummary {
  return {
    totalTasks,
    completedTasks,
    percentage: totalTasks ? Math.round((100 * completedTasks) / totalTasks) : 0,
  };
}

export function localDate(timezone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function isOverdue(task: Pick<Task, 'completed' | 'deadline'>, today: string): boolean {
  return !task.completed && task.deadline !== null && task.deadline < today;
}
