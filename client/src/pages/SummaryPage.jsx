import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTimer } from '../context/TimerContext.jsx';
import { duration, dueLabel, localDate, prettyDay, timeOfDay } from '../utils/format.js';
import WeeklyChart from '../components/WeeklyChart.jsx';
import Spinner from '../components/Spinner.jsx';

function shiftDay(ymd, delta) {
  const [y, m, d] = ymd.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + delta));
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function SummaryPage() {
  const { user } = useAuth();
  const { revision, active, elapsed } = useTimer();
  const today = localDate();
  const [date, setDate] = useState(today);
  const isToday = date === today;

  const daily = useAsync(() => api.daily(date).then((d) => ({ ...d, fetchedAt: Date.now() })), [date, revision]);
  const weekly = useAsync(() => api.weekly(today), [today, revision]);
  const s = daily.data;

  // The server counts a running session up to the moment of the request;
  // keep today's numbers ticking from there. (`elapsed` re-renders every second.)
  const liveExtra = isToday && active && s && elapsed >= 0 ? Math.max(0, (Date.now() - s.fetchedAt) / 1000) : 0;
  const total = s ? s.totalSeconds : 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{prettyDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
        </div>
        <div className="day-switch" aria-label="Choose day">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDate(shiftDay(date, -1))} aria-label="Previous day">
            ‹
          </button>
          <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Summary date" />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDate(shiftDay(date, 1))}
            disabled={isToday}
            aria-label="Next day"
          >
            ›
          </button>
        </div>
      </header>

      {daily.error && <p className="form-error">{daily.error.message}</p>}
      {!s ? (
        <Spinner />
      ) : (
        <>
          <section className="stats" aria-label={`Summary for ${isToday ? 'today' : prettyDay(date)}`}>
            <Stat label={isToday ? 'Tracked today' : 'Tracked'} value={duration(total + liveExtra)} hint={`${s.sessionCount} session${s.sessionCount === 1 ? '' : 's'}`} />
            <Stat label="Tasks worked on" value={s.tasksWorkedOn.length} />
            <Stat label="Completed" value={s.completedTasks.length} tone="good" />
            <Stat label="Still open" value={s.inProgressTasks.length + s.pendingTasks.length} hint={`${s.inProgressTasks.length} in progress · ${s.pendingTasks.length} pending`} />
          </section>

          <div className="summary-grid">
            <section className="card">
              <div className="card-head">
                <h2>Worked on</h2>
              </div>
              {s.tasksWorkedOn.length === 0 ? (
                <Empty text={isToday ? 'No time tracked yet today.' : 'No time tracked on this day.'} cta={isToday} />
              ) : (
                <ul className="bars">
                  {s.tasksWorkedOn.map((t) => (
                    <li key={t.id}>
                      <div className="bar-label">
                        <span>
                          {t.title} {active?.taskId === t.id && isToday && <span className="badge badge-live">live</span>}
                        </span>
                        <span className="muted">
                          {duration(t.seconds + (active?.taskId === t.id ? liveExtra : 0))}
                        </span>
                      </div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(t.seconds / Math.max(1, s.tasksWorkedOn[0].seconds)) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Completed</h2>
              </div>
              {s.completedTasks.length === 0 ? (
                <p className="muted small">Nothing marked complete {isToday ? 'yet' : 'on this day'}.</p>
              ) : (
                <ul className="simple-list">
                  {s.completedTasks.map((t) => (
                    <li key={t.id}>
                      <span className="check" aria-hidden="true">✓</span>
                      <span>{t.title}</span>
                      <span className="muted small">{timeOfDay(t.completedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <div className="card-head">
                <h2>In progress & pending</h2>
                <Link to="/tasks" className="small">All tasks →</Link>
              </div>
              {s.inProgressTasks.length + s.pendingTasks.length === 0 ? (
                <p className="muted small">All clear. Nothing open.</p>
              ) : (
                <ul className="simple-list">
                  {[...s.inProgressTasks, ...s.pendingTasks].map((t) => {
                    const due = dueLabel(t.dueDate);
                    return (
                      <li key={t.id}>
                        <span className={`dot s-${t.status}`} aria-hidden="true" />
                        <span>{t.title}</span>
                        {due && <span className={`badge badge-${due.tone}`}>{due.text}</span>}
                        <span className="muted small">{t.status === 'in_progress' ? 'In progress' : 'Pending'}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card span-2">
              <div className="card-head">
                <h2>Last 7 days</h2>
                {weekly.data && (
                  <span className="muted small">
                    {duration(weekly.data.totalSeconds)} tracked · {weekly.data.completedCount} completed
                  </span>
                )}
              </div>
              {weekly.data ? (
                <WeeklyChart days={weekly.data.days} selected={date} onSelect={setDate} />
              ) : (
                <Spinner />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint, tone }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

function Empty({ text, cta }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {cta && <Link to="/tasks" className="btn btn-primary btn-sm">Start a timer</Link>}
    </div>
  );
}
