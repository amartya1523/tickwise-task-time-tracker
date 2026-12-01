import { z } from 'zod';

function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), 'Invalid date');

// The browser sends its IANA time zone so "today" means the user's today.
const tz = z.string().max(64).refine(isValidTimeZone, 'Unknown time zone').default('UTC');

export const dailySchema = z.object({ date: date.optional(), tz });
export const weeklySchema = z.object({ end: date.optional(), tz });

export function todayIn(timeZone) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}
