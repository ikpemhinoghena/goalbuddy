import { Suspense } from 'react';
import { PlanPage } from '@/components/goals/plan-page';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { privateMetadata } from '@/lib/metadata';

export const metadata = privateMetadata(
  'Milestone',
  'Manage a private milestone in your goal plan.',
);

export default function Page(props: PageProps<'/goals/[goalId]/milestones/[milestoneId]'>) {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <PlanPage {...props} kind="milestones" mode="detail" />
    </Suspense>
  );
}
