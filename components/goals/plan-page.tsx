import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDate, formatTimestamp } from '@/lib/format';
import { isOverdue, localDate, summarizeProgress } from '@/lib/progress';
import { requireUser } from '@/lib/server/current-user';
import { getDatabase } from '@/lib/server/database';
import { getGoalPlan } from '@/lib/server/plan';
import type { PlanKind } from '@/lib/validation/plan';
import { PageIntro } from '@/components/ui/page-intro';
import { FormMessage } from '@/components/ui/form-message';
import { buttonStyles } from '@/components/ui/styles';
import { PlanActions } from './plan-actions';
import { PlanForm } from './plan-form';
import { ProgressSummary } from './progress-summary';

type Props = {
  params: Promise<{ goalId: string; milestoneId?: string; taskId?: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  kind: PlanKind;
  mode: 'new' | 'edit' | 'detail';
};

export async function PlanPage({ params, searchParams, kind, mode }: Props) {
  const user = await requireUser();
  const route = await params;
  const query = await searchParams;
  const plan = await getGoalPlan(getDatabase(), user.id, route.goalId);
  if (!plan) notFound();
  const itemId = kind === 'tasks' ? route.taskId : route.milestoneId;
  const task = kind === 'tasks' ? plan.tasks.find((entry) => entry.id === itemId) : undefined;
  const item = kind === 'tasks' ? task : plan.milestones.find((entry) => entry.id === itemId);
  if (mode !== 'new' && !item) notFound();
  const selected = typeof query.milestoneId === 'string' ? query.milestoneId : undefined;
  if (selected && !plan.milestones.some((milestone) => milestone.id === selected)) notFound();
  const singular = kind === 'tasks' ? 'task' : 'milestone';
  if (mode !== 'detail')
    return (
      <>
        <PageIntro
          eyebrow={plan.goal.title}
          title={`${mode === 'new' ? 'New' : 'Edit'} ${singular}`}
          description="Keep the next step clear and manageable."
        />
        <PlanForm
          key={item ? `${item.id}:${item.revision}` : `${kind}:${selected ?? ''}`}
          goalId={plan.goal.id}
          kind={kind}
          item={item}
          milestones={plan.milestones}
          milestoneId={selected}
        />
      </>
    );
  if (!item) notFound();
  const tasks = plan.tasks.filter((task) => task.milestoneId === item.id);
  return (
    <>
      <PageIntro eyebrow={plan.goal.title} title={item.title}>
        <Link
          href={`/goals/${plan.goal.id}/${kind}/${item.id}/edit`}
          className={buttonStyles.secondary}
        >
          Edit {singular}
        </Link>
      </PageIntro>
      <FormMessage
        tone="success"
        message={query.saved === '1' ? `${kind === 'tasks' ? 'Task' : 'Milestone'} saved.` : null}
      />
      <section
        aria-label={`${singular} details`}
        className="space-y-5 rounded-2xl border border-border bg-white p-6 sm:p-8"
      >
        <p className="whitespace-pre-line break-words leading-7 text-muted">
          {item.description || 'No description yet.'}
        </p>
        <dl className="flex flex-wrap gap-8">
          <div>
            <dt className="font-semibold">Deadline</dt>
            <dd>{item.deadline ? formatDate(item.deadline) : 'None'}</dd>
          </div>
          {task ? (
            <>
              <div>
                <dt className="font-semibold">Status</dt>
                <dd>
                  {task.completed
                    ? 'Complete'
                    : isOverdue(task, localDate(user.timezone))
                      ? 'Overdue'
                      : 'To do'}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Milestone</dt>
                <dd>
                  {plan.milestones.find((milestone) => milestone.id === task.milestoneId)?.title ??
                    'Direct goal task'}
                </dd>
              </div>
              {task.completedAt ? (
                <div>
                  <dt className="font-semibold">Completed</dt>
                  <dd>{formatTimestamp(task.completedAt, user.timezone)}</dd>
                </div>
              ) : null}
            </>
          ) : null}
        </dl>
        <PlanActions item={item} kind={kind} tasks={tasks.length} />
      </section>
      {kind === 'milestones' ? (
        <section aria-labelledby="milestone-tasks" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="milestone-tasks" className="text-2xl font-semibold">
              Milestone tasks
            </h2>
            <Link
              href={`/goals/${plan.goal.id}/tasks/new?milestoneId=${item.id}`}
              className={buttonStyles.secondary}
            >
              Add task
            </Link>
          </div>
          <ProgressSummary progress={summarizeProgress(tasks)} label="Milestone progress" />
          {tasks.length ? (
            <ul className="space-y-3">
              {tasks.map((task) => (
                <li key={task.id} className="rounded-xl border border-border p-4">
                  <Link
                    href={`/goals/${plan.goal.id}/tasks/${task.id}`}
                    className="break-words font-semibold text-primary hover:underline"
                  >
                    {task.title}
                  </Link>
                  <p className="mt-2 text-sm text-muted">{task.completed ? 'Complete' : 'To do'}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">No tasks in this milestone yet.</p>
          )}
        </section>
      ) : null}
      <Link
        href={`/goals/${plan.goal.id}`}
        className="inline-block font-semibold text-primary hover:underline"
      >
        Back to goal
      </Link>
    </>
  );
}
