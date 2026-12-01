import { useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';
import { useTimer } from '../context/TimerContext.jsx';
import { clock, duration, localDate, prettyDay, timeOfDay } from '../utils/format.js';
import LogFormModal from '../components/LogFormModal.jsx';
import Spinner from '../components/Spinner.jsx';

export default function TimeLogsPage() {
  const { revision, active, elapsed, notifyChange } = useTimer();
  const [taskId, setTaskId] = useState('');
  const [modal, setModal] = useState(null); // { log? }
  const [actionError, setActionError] = useState('');

  const tasksQuery = useAsync(() => api.listTasks().then((r) => r.tasks), [revision]);
  const logsQuery = useAsync(() => api.listLogs({ taskId }).then((r) => r.logs), [taskId, revision]);
  const tasks = tasksQuery.data ?? [];
  const logs = logsQuery.data ?? [];

  const liveSeconds = (log) => (log.endedAt ? log.durationSeconds : active?.id === log.id ? elapsed : log.durationSeconds);

  const groups = useMemo(() => {
    const byDay = new Map();
    for (const log of logs) {
      const day = localDate(new Date(log.startedAt));
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(log);
    }
    return [...byDay.entries()];
  }, [logs]);

  const totals = useMemo(
    () => tasks.filter((t) => t.totalSeconds > 0 || t.isTracking).sort((a, b) => b.totalSeconds - a.totalSeconds),
    [tasks],
  );
  const maxTotal = Math.max(1, ...totals.map((t) => t.totalSeconds));

  const onDelete = async (log) => {
    if (!window.confirm('Delete this time entry?')) return;
    setActionError('');
    try {
      await api.deleteLog(log.id);
      notifyChange();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Time logs</h1>
          <p className="muted">Every tracked session, newest first.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModal({})} disabled={!tasks.length}>
          + Add time
        </button>
      </header>

      <div className="logs-layout">
        <section className="card" aria-label="Sessions">
          <div className="card-head">
            <h2>Sessions</h2>
            <select value={taskId} onChange={(e) => setTaskId(e.target.value)} aria-label="Filter by task">
              <option value="">All tasks</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </div>
          {actionError && <p className="form-error" role="alert">{actionError}</p>}
          {logsQuery.error && <p className="form-error">{logsQuery.error.message}</p>}
          {logsQuery.loading && !logsQuery.data ? (
            <Spinner />
          ) : logs.length === 0 ? (
            <div className="empty">
              <p>No sessions yet. Press Start on a task to begin tracking.</p>
            </div>
          ) : (
            groups.map(([day, dayLogs]) => (
              <div key={day} className="log-day">
                <div className="log-day-head">
                  <span>{day === localDate() ? 'Today' : prettyDay(day)}</span>
                  <span className="muted">{duration(dayLogs.reduce((s, l) => s + liveSeconds(l), 0))}</span>
                </div>
                <ul className="log-list">
                  {dayLogs.map((log) => (
                    <li key={log.id} className={`log ${log.endedAt ? '' : 'running'}`}>
                      <div className="log-main">
                        <strong>{log.taskTitle}</strong>
                        <span className="muted small">
                          {timeOfDay(log.startedAt)} – {log.endedAt ? timeOfDay(log.endedAt) : 'now'}
                          {log.note && <> · {log.note}</>}
                        </span>
                      </div>
                      <span className="log-duration">
                        {log.endedAt ? duration(log.durationSeconds) : clock(liveSeconds(log))}
                      </span>
                      <div className="log-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ log })}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-danger-text"
                          onClick={() => onDelete(log)}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        <aside className="card" aria-label="Time per task">
          <div className="card-head">
            <h2>Total per task</h2>
          </div>
          {totals.length === 0 ? (
            <p className="muted small">Totals appear once you track time.</p>
          ) : (
            <ul className="bars">
              {totals.map((t) => {
                const secs = t.id === active?.taskId ? t.finishedSeconds + elapsed : t.totalSeconds;
                return (
                  <li key={t.id}>
                    <div className="bar-label">
                      <span>{t.title}</span>
                      <span className="muted">{duration(secs)}</span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.min(100, (secs / maxTotal) * 100)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      {modal && (
        <LogFormModal
          log={modal.log}
          tasks={tasks}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            notifyChange();
          }}
        />
      )}
    </div>
  );
}
