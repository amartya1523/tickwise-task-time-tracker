import { useState } from 'react';
import { useTimer } from '../context/TimerContext.jsx';
import { STATUS_LABELS, clock, dueLabel, duration } from '../utils/format.js';
import { PlayIcon, StopIcon } from './TimerBar.jsx';

export default function TaskItem({ task, onStatusChange, onEdit, onDelete }) {
  const { active, elapsed, busy, start, stop } = useTimer();
  const [error, setError] = useState('');
  const running = active?.taskId === task.id;
  const due = task.status !== 'completed' ? dueLabel(task.dueDate) : null;

  // While running, finished sessions + the live session ticking in the timer.
  const shownTotal = running ? task.finishedSeconds + elapsed : task.totalSeconds;

  const toggleTimer = async () => {
    setError('');
    try {
      if (running) await stop();
      else await start(task.id);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <li className={`task ${task.status} ${running ? 'running' : ''}`}>
      <div className="task-main">
        <div className="task-title-row">
          <span className={`prio prio-${task.priority}`} title={`${task.priority} priority`} />
          <h3 className="task-title">{task.title}</h3>
        </div>
        {task.description && <p className="task-desc">{task.description}</p>}
        <div className="task-meta">
          <select
            className={`status-select s-${task.status}`}
            value={task.status}
            onChange={(e) => onStatusChange(task, e.target.value)}
            aria-label={`Status of ${task.title}`}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {due && <span className={`badge badge-${due.tone}`}>{due.text}</span>}
          <span className="task-total" title="Total time tracked">
            <ClockIcon /> {running ? clock(shownTotal) : duration(task.totalSeconds)}
          </span>
        </div>
        {error && <p className="form-error">{error}</p>}
      </div>
      <div className="task-actions">
        {task.status !== 'completed' && (
          <button
            type="button"
            className={`btn btn-sm ${running ? 'btn-stop' : 'btn-start'}`}
            onClick={toggleTimer}
            disabled={busy}
          >
            {running ? <><StopIcon /> Stop</> : <><PlayIcon /> Start</>}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>
          Edit
        </button>
        <button type="button" className="btn btn-ghost btn-sm btn-danger-text" onClick={() => onDelete(task)}>
          Delete
        </button>
      </div>
    </li>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 4.8V8l2 1.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
