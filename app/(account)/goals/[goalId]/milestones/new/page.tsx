import { Suspense } from 'react';
import { PlanPage } from '@/components/goals/plan-page';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { privateMetadata } from '@/lib/metadata';

export const metadata = privateMetadata(
  'New milestone',
  'Manage a private milestone in your goal plan.',
);

export default function Page(props: PageProps<'/goals/[goalId]/milestones/new'>) {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <PlanPage {...props} kind="milestones" mode="new" />
    </Suspense>
  );
}
