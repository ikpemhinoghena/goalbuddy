import {
  combineFields,
  isRecord,
  isUuid,
  objectRequired,
  optionalDate,
  optionalText,
  rejectUnknownFields,
  requiredText,
  revisionField,
  textLimits,
  type FieldErrors,
  type Validation,
} from './fields';

export type PlanKind = 'milestones' | 'tasks';
export type PlanFields = { title: string; description: string; deadline: string | null };
export type PlanCreateInput = PlanFields & { milestoneId?: string | null };
export type PlanPatchInput = Partial<PlanCreateInput> & { revision: number; completed?: boolean };

function milestoneField(value: unknown): Validation<string | null> {
  return value === null || value === undefined
    ? { ok: true, value: null }
    : typeof value === 'string' && isUuid(value)
      ? { ok: true, value }
      : { ok: false, errors: { milestoneId: 'Choose a valid milestone or no milestone.' } };
}

export function validatePlanCreate(input: unknown, kind: PlanKind): Validation<PlanCreateInput> {
  if (!isRecord(input)) return objectRequired();
  const allowed = [
    'title',
    'description',
    'deadline',
    ...(kind === 'tasks' ? ['milestoneId'] : []),
  ];
  const fields = combineFields(
    {
      title: requiredText(input.title, 'Title', textLimits.title),
      description: optionalText(input.description, 'Description', textLimits.description),
      deadline: optionalDate(input.deadline, 'Deadline'),
    },
    rejectUnknownFields(input, allowed),
  );
  if (!fields.ok) return fields;
  if (kind === 'milestones') return fields;
  const milestone = milestoneField(input.milestoneId);
  return milestone.ok
    ? { ok: true, value: { ...fields.value, milestoneId: milestone.value } }
    : milestone;
}

export function validatePlanPatch(input: unknown, kind: PlanKind): Validation<PlanPatchInput> {
  if (!isRecord(input)) return objectRequired();
  const allowed = [
    'title',
    'description',
    'deadline',
    'revision',
    ...(kind === 'tasks' ? ['milestoneId', 'completed'] : []),
  ];
  const errors: FieldErrors = rejectUnknownFields(input, allowed);
  const revision = revisionField(input.revision);
  if ('error' in revision) errors.revision = revision.error;
  const value: PlanPatchInput = { revision: 'value' in revision ? revision.value : 0 };
  if ('title' in input) {
    const field = requiredText(input.title, 'Title', textLimits.title);
    if ('error' in field) errors.title = field.error;
    else value.title = field.value;
  }
  if ('description' in input) {
    const field = optionalText(input.description, 'Description', textLimits.description);
    if ('error' in field) errors.description = field.error;
    else value.description = field.value;
  }
  if ('deadline' in input) {
    const field = optionalDate(input.deadline, 'Deadline');
    if ('error' in field) errors.deadline = field.error;
    else value.deadline = field.value;
  }
  if (kind === 'tasks' && 'milestoneId' in input) {
    const field = milestoneField(input.milestoneId);
    if (!field.ok) Object.assign(errors, field.errors);
    else value.milestoneId = field.value;
  }
  if (kind === 'tasks' && 'completed' in input) {
    if (typeof input.completed !== 'boolean')
      errors.completed = 'Completion must be true or false.';
    else value.completed = input.completed;
  }
  if (Object.keys(value).length === 1) errors.form = 'Provide at least one field to update.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
