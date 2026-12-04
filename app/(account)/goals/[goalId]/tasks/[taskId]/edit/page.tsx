import { Suspense } from 'react';
import { PlanPage } from '@/components/goals/plan-page';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { privateMetadata } from '@/lib/metadata';

export const metadata = privateMetadata('Edit task', 'Manage a private task in your goal plan.');

export default function Page(props: PageProps<'/goals/[goalId]/tasks/[taskId]/edit'>) {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <PlanPage {...props} kind="tasks" mode="edit" />
    </Suspense>
  );
}
