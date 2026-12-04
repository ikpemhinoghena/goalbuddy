import Link from 'next/link';
import type { GoalPlan } from '@/lib/server/plan';
import { isOverdue, summarizeProgress } from '@/lib/progress';
import { formatDate } from '@/lib/format';
import { buttonStyles } from '@/components/ui/styles';
import { ProgressSummary } from './progress-summary';

export function PlanList({ plan, today }: { plan: GoalPlan; today: string }) {
  return (
    <div className="space-y-8">
      <section
        aria-labelledby="goal-progress"
        className="rounded-2xl border border-border bg-white p-6"
      >
        <h2 id="goal-progress" className="mb-4 text-xl font-semibold">
          Your progress
        </h2>
        <ProgressSummary progress={summarizeProgress(plan.tasks)} label="Goal progress" />
      </section>
      <section aria-labelledby="milestone-list" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="milestone-list" className="text-2xl font-semibold">
            Milestones
          </h2>
          <Link href={`/goals/${plan.goal.id}/milestones/new`} className={buttonStyles.secondary}>
            Add milestone
          </Link>
        </div>
        {plan.milestones.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {plan.milestones.map((milestone) => (
              <li
                key={milestone.id}
                className="space-y-4 rounded-2xl border border-border bg-white p-5"
              >
                <Link
                  href={`/goals/${plan.goal.id}/milestones/${milestone.id}`}
                  className="block break-words text-lg font-semibold text-primary hover:underline"
                >
                  {milestone.title}
                </Link>
                <p className="text-sm text-muted">
                  {milestone.deadline ? `Due ${formatDate(milestone.deadline)}` : 'No deadline'}
                </p>
                <ProgressSummary
                  progress={summarizeProgress(
                    plan.tasks.filter((task) => task.milestoneId === milestone.id),
                  )}
                  label="Milestone progress"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-surface p-5 text-muted">
            No milestones yet. Group related tasks around an outcome, or add tasks directly to your
            goal.
          </p>
        )}
      </section>
      <section aria-labelledby="task-list" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="task-list" className="text-2xl font-semibold">
            Tasks
          </h2>
          <Link href={`/goals/${plan.goal.id}/tasks/new`} className={buttonStyles.secondary}>
            Add task
          </Link>
        </div>
        {plan.tasks.length ? (
          <ul className="space-y-3">
            {plan.tasks.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-5"
              >
                <div className="min-w-0 space-y-1">
                  <Link
                    href={`/goals/${plan.goal.id}/tasks/${task.id}`}
                    className="break-words font-semibold text-primary hover:underline"
                  >
                    {task.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {task.milestoneId
                      ? plan.milestones.find((milestone) => milestone.id === task.milestoneId)
                          ?.title
                      : 'Direct goal task'}
                    {task.deadline ? ` · Due ${formatDate(task.deadline)}` : ''}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-3 py-1 text-sm font-semibold ${isOverdue(task, today) ? 'bg-white text-error' : 'bg-accent-soft text-primary-dark'}`}
                >
                  {task.completed ? 'Complete' : isOverdue(task, today) ? 'Overdue' : 'To do'}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-surface p-5 text-muted">
            No tasks yet. Add one small next step.
          </p>
        )}
      </section>
    </div>
  );
}
