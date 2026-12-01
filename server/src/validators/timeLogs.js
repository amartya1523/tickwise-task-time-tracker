import { z } from 'zod';

const MAX_SESSION_HOURS = 24;
const note = z.string().trim().max(500, 'Note is too long');
const timestamp = z.iso.datetime({ offset: true, message: 'Use an ISO 8601 date-time' });

export const startSchema = z.object({
  taskId: z.string().uuid('Invalid task id'),
  note: note.optional().default(''),
});

function checkRange(v, ctx) {
  if (!v.startedAt || !v.endedAt) return;
  const start = Date.parse(v.startedAt);
  const end = Date.parse(v.endedAt);
  if (end <= start) {
    ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'End time must be after start time' });
  }
  if (end > Date.now() + 60_000) {
    ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'End time cannot be in the future' });
  }
  if (end - start > MAX_SESSION_HOURS * 3600_000) {
    ctx.addIssue({ code: 'custom', path: ['endedAt'], message: `A session cannot exceed ${MAX_SESSION_HOURS} hours` });
  }
}

// Manual entry for time that was not tracked live.
export const createLogSchema = z
  .object({
    taskId: z.string().uuid('Invalid task id'),
    startedAt: timestamp,
    endedAt: timestamp,
    note: note.optional().default(''),
  })
  .superRefine(checkRange);

export const updateLogSchema = z
  .object({ startedAt: timestamp, endedAt: timestamp, note })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update')
  .superRefine(checkRange);

export const listLogsSchema = z.object({
  taskId: z.string().uuid('Invalid task id').optional(),
  from: timestamp.optional(),
  to: timestamp.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

export const logIdSchema = z.object({ id: z.string().uuid('Invalid time log id') });
