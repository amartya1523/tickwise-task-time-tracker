export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const listeners = new Set();
/** Lets the auth layer react when any request finds the session has expired. */
export function onUnauthorized(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) listeners.forEach((fn) => fn());
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.details);
  }
  return data;
}

const qs = (params) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null);
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export const api = {
  me: () => request('GET', '/auth/me'),
  login: (body) => request('POST', '/auth/login', body),
  signup: (body) => request('POST', '/auth/signup', body),
  logout: () => request('POST', '/auth/logout'),

  suggestTask: (input) => request('POST', '/tasks/suggest', { input }),
  listTasks: (params = {}) => request('GET', `/tasks${qs(params)}`),
  createTask: (body) => request('POST', '/tasks', body),
  updateTask: (id, body) => request('PATCH', `/tasks/${id}`, body),
  deleteTask: (id) => request('DELETE', `/tasks/${id}`),

  activeLog: () => request('GET', '/time-logs/active'),
  startTimer: (taskId) => request('POST', '/time-logs/start', { taskId }),
  stopTimer: (id) => request('POST', `/time-logs/${id}/stop`),
  listLogs: (params = {}) => request('GET', `/time-logs${qs(params)}`),
  createLog: (body) => request('POST', '/time-logs', body),
  updateLog: (id, body) => request('PATCH', `/time-logs/${id}`, body),
  deleteLog: (id) => request('DELETE', `/time-logs/${id}`),

  daily: (date) => request('GET', `/summary/daily${qs({ date, tz: timeZone })}`),
  weekly: (end) => request('GET', `/summary/weekly${qs({ end, tz: timeZone })}`),
};
