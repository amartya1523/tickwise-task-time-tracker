const pad = (n) => String(n).padStart(2, '0');

/** 3725 -> "01:02:05" (for the live timer) */
export function clock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** 3725 -> "1h 2m", 45 -> "45s" (for totals) */
export function duration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function timeOfDay(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function shortDate(iso) {
  return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** Local YYYY-MM-DD */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" -> "Mon, 1 Dec" without timezone drift */
export function prettyDay(ymd, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], opts);
}

/** For <input type="datetime-local"> */
export function toLocalInput(date) {
  const d = new Date(date);
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function dueLabel(dueDate) {
  if (!dueDate) return null;
  const today = localDate();
  if (dueDate < today) return { text: `Overdue · ${prettyDay(dueDate, { day: 'numeric', month: 'short' })}`, tone: 'danger' };
  if (dueDate === today) return { text: 'Due today', tone: 'warn' };
  return { text: `Due ${prettyDay(dueDate, { day: 'numeric', month: 'short' })}`, tone: 'muted' };
}

export const STATUS_LABELS = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};
