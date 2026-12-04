import Link from 'next/link';
import { Suspense } from 'react';
import { privateMetadata } from '@/lib/metadata';
import { requireUser } from '@/lib/server/current-user';
import { getDatabase } from '@/lib/server/database';
import { getWorkspace } from '@/lib/server/dashboard';
import { ProgressSummary } from '@/components/goals/progress-summary';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { PageIntro } from '@/components/ui/page-intro';
import { buttonStyles } from '@/components/ui/styles';

export const metadata = privateMetadata(
  'Dashboard',
  'View your private goal progress and next steps.',
);

export default function DashboardPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const workspace = await getWorkspace(getDatabase(), user.id, user.timezone);
  return (
    <>
      <PageIntro
        eyebrow="Your workspace"
        title="Small steps add up."
        description="Your progress comes from the tasks you complete."
      >
        <Link href="/goals/new" className={buttonStyles.primary}>
          Create goal
        </Link>
      </PageIntro>
      <section
        aria-label="Account progress"
        className="space-y-4 rounded-2xl border border-border bg-white p-6 sm:p-8"
      >
        <ProgressSummary progress={workspace.progress} label="Overall progress" />
        <p className="text-muted">
          {workspace.goals.length} goals · {workspace.overdueTasks} overdue incomplete tasks
        </p>
      </section>
      {workspace.goals.length ? (
        <section aria-labelledby="dashboard-goals" className="space-y-4">
          <h2 id="dashboard-goals" className="text-2xl font-semibold">
            Your goals
          </h2>
          <ul className="grid gap-5 sm:grid-cols-2">
            {workspace.goals.map((goal) => (
              <li key={goal.id} className="space-y-4 rounded-2xl border border-border bg-white p-6">
                <Link
                  href={`/goals/${goal.id}`}
                  className="block break-words text-xl font-semibold text-primary hover:underline"
                >
                  {goal.title}
                </Link>
                <ProgressSummary progress={goal.progress} label="Goal progress" />
                <p className="text-sm text-muted">{goal.overdueTasks} overdue incomplete tasks</p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title="Every plan starts with one goal"
          description="Create a goal, add your next steps, and watch your progress grow."
          action={{ href: '/goals/new', label: 'Create your first goal' }}
        />
      )}
    </>
  );
}
