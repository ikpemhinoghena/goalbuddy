'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { readApiError } from '@/lib/api-contract';
import type { Milestone, Task } from '@/lib/models';
import { isRecord, textLimits, type FieldErrors } from '@/lib/validation/fields';
import { validatePlanCreate, validatePlanPatch, type PlanKind } from '@/lib/validation/plan';
import { FormField } from '@/components/ui/form-field';
import { FormMessage } from '@/components/ui/form-message';
import { buttonStyles, fieldStyles } from '@/components/ui/styles';

type Props = {
  goalId: string;
  kind: PlanKind;
  item?: Milestone | Task;
  milestones: Milestone[];
  milestoneId?: string;
};

export function PlanForm({ goalId, kind, item, milestones, milestoneId }: Props) {
  const router = useRouter();
  const messageRef = useRef<HTMLDivElement>(null);
  const singular = kind === 'tasks' ? 'task' : 'milestone';
  const [values, setValues] = useState({
    title: item?.title ?? '',
    description: item?.description ?? '',
    deadline: item?.deadline ?? '',
    milestoneId: item && 'milestoneId' in item ? (item.milestoneId ?? '') : (milestoneId ?? ''),
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(item?.revision);
  const back = `/goals/${goalId}${item ? `/${kind}/${item.id}` : ''}`;

  function fail(message: string, errors: FieldErrors = {}) {
    setMessage(message);
    setErrors(errors);
    requestAnimationFrame(() => messageRef.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const payload = {
      title: values.title,
      description: values.description,
      deadline: values.deadline || null,
      ...(kind === 'tasks' ? { milestoneId: values.milestoneId || null } : {}),
      ...(item ? { revision } : {}),
    };
    const input = item ? validatePlanPatch(payload, kind) : validatePlanCreate(payload, kind);
    if (!input.ok)
      return fail('Check the highlighted fields. Your entries have been kept.', input.errors);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/goals/${goalId}/${kind}${item ? `/${item.id}` : ''}`, {
        method: item ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => null);
      const saved = isRecord(body) ? body[singular] : null;
      if (
        response.ok &&
        isRecord(saved) &&
        typeof saved.id === 'string' &&
        typeof saved.revision === 'number'
      ) {
        setRevision(saved.revision);
        setErrors({});
        if (!item)
          setValues({ title: '', description: '', deadline: '', milestoneId: milestoneId ?? '' });
        router.push(`/goals/${goalId}/${kind}/${saved.id}?saved=1`);
        router.refresh();
        return;
      }
      const error = readApiError(body);
      fail(
        response.status === 401
          ? 'Your session ended. Sign in again before saving. Your entries have been kept.'
          : (error?.message ?? 'The change was not saved.'),
        error?.fields,
      );
    } catch {
      fail(
        'The save could not be confirmed. Check the saved plan before trying again. Your entries have been kept.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-6">
      <FormMessage ref={messageRef} tone="error" message={message} />
      <FormField id="plan-title" label="Title" required error={errors.title}>
        {(control) => (
          <input
            {...control}
            name="title"
            required
            maxLength={textLimits.title}
            value={values.title}
            onChange={(event) => setValues({ ...values, title: event.target.value })}
            className={fieldStyles}
          />
        )}
      </FormField>
      <FormField
        id="plan-description"
        label="Description"
        hint="Optional. Up to 5,000 characters."
        error={errors.description}
      >
        {(control) => (
          <textarea
            {...control}
            name="description"
            rows={5}
            maxLength={textLimits.description}
            value={values.description}
            onChange={(event) => setValues({ ...values, description: event.target.value })}
            className={fieldStyles}
          />
        )}
      </FormField>
      <FormField
        id="plan-deadline"
        label="Deadline"
        hint="Optional. Past dates are allowed. Keep it within the goal and milestone deadlines."
        error={errors.deadline}
      >
        {(control) => (
          <input
            {...control}
            type="date"
            name="deadline"
            value={values.deadline}
            onChange={(event) => setValues({ ...values, deadline: event.target.value })}
            className={fieldStyles}
          />
        )}
      </FormField>
      {kind === 'tasks' ? (
        <FormField id="plan-milestone" label="Milestone" error={errors.milestoneId}>
          {(control) => (
            <select
              {...control}
              name="milestoneId"
              value={values.milestoneId}
              onChange={(event) => setValues({ ...values, milestoneId: event.target.value })}
              className={fieldStyles}
            >
              <option value="">No milestone (direct goal task)</option>
              {milestones.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>
                  {milestone.title}
                </option>
              ))}
            </select>
          )}
        </FormField>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button disabled={pending} type="submit" className={buttonStyles.primary}>
          {pending ? 'Saving…' : item ? 'Save changes' : `Create ${singular}`}
        </button>
        <Link href={back} className={buttonStyles.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
