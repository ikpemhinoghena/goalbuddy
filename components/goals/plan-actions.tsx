'use client';

import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import type { Milestone, Task } from '@/lib/models';
import { readApiError } from '@/lib/api-contract';
import { pluralize } from '@/lib/format';
import type { PlanKind } from '@/lib/validation/plan';
import { FormMessage } from '@/components/ui/form-message';
import { buttonStyles } from '@/components/ui/styles';

export function PlanActions({
  item,
  kind,
  tasks = 0,
}: {
  item: Milestone | Task;
  kind: PlanKind;
  tasks?: number;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const impact = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const singular = kind === 'tasks' ? 'task' : 'milestone';

  async function mutate(method: 'PATCH' | 'DELETE') {
    if (pending) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(`/api/goals/${item.goalId}/${kind}/${item.id}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revision: item.revision,
          ...(method === 'PATCH' && 'completed' in item ? { completed: !item.completed } : {}),
        }),
      });
      if (response.ok) {
        if (method === 'DELETE') {
          dialog.current?.close();
          router.push(`/goals/${item.goalId}?deleted=${singular}`);
        } else
          setSuccess('completed' in item && item.completed ? 'Task reopened.' : 'Task completed.');
        router.refresh();
      } else {
        const failure = readApiError(await response.json().catch(() => null));
        setError(failure?.message ?? 'The change was not saved.');
      }
    } catch {
      setError('The change could not be confirmed. Reload the saved plan before trying again.');
    }
    setPending(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        {'completed' in item ? (
          <button
            disabled={pending}
            type="button"
            onClick={() => mutate('PATCH')}
            className={buttonStyles.primary}
          >
            {pending ? 'Saving…' : item.completed ? 'Reopen task' : 'Mark complete'}
          </button>
        ) : null}
        <button
          ref={trigger}
          disabled={pending}
          type="button"
          className={buttonStyles.secondary}
          onClick={() => {
            setError(null);
            dialog.current?.showModal();
            cancel.current?.focus();
          }}
        >
          Delete {singular}
        </button>
      </div>
      <FormMessage tone="success" message={success} />
      <FormMessage tone="error" message={error} />
      <dialog
        ref={dialog}
        aria-labelledby={heading}
        aria-describedby={impact}
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onClose={() => trigger.current?.focus()}
        className="m-auto w-[min(32rem,calc(100%-2.5rem))] rounded-2xl border border-border bg-white p-6 text-foreground shadow-xl backdrop:bg-foreground/50 sm:p-8"
      >
        <h2 id={heading} className="text-2xl font-semibold">
          Delete this {singular}?
        </h2>
        <p id={impact} className="mt-4 break-words leading-7 text-muted">
          “{item.title}” will be permanently deleted
          {kind === 'milestones' ? ` along with ${pluralize(tasks, 'task')}` : ''}. This cannot be
          undone.
        </p>
        <div className="mt-4">
          <FormMessage tone="error" message={error} />
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            ref={cancel}
            disabled={pending}
            type="button"
            onClick={() => dialog.current?.close()}
            className={buttonStyles.secondary}
          >
            Cancel
          </button>
          <button
            disabled={pending}
            type="button"
            onClick={() => mutate('DELETE')}
            className={buttonStyles.danger}
          >
            {pending ? 'Deleting…' : `Delete ${singular}`}
          </button>
        </div>
      </dialog>
    </div>
  );
}
