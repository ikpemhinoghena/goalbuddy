import type { ProgressSummary as Summary } from '@/lib/models';

export function ProgressSummary({
  progress,
  label = 'Task progress',
}: {
  progress: Summary;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap justify-between gap-2 font-semibold">
        <span>{label}</span>
        <span>{progress.percentage}%</span>
      </p>
      <progress
        aria-label={label}
        max={100}
        value={progress.percentage}
        className="h-3 w-full accent-primary"
      />
      <p className="text-sm text-muted">
        {progress.totalTasks
          ? `${progress.completedTasks} of ${progress.totalTasks} tasks complete`
          : 'No tasks yet. Add a task to begin.'}
      </p>
    </div>
  );
}
