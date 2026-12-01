import { useState } from 'react';
import { useTimer } from '../context/TimerContext.jsx';
import { clock, timeOfDay } from '../utils/format.js';

export default function TimerBar() {
  const { active, elapsed, busy, stop } = useTimer();
  const [error, setError] = useState('');

  if (!active) return null;

  const onStop = async () => {
    setError('');
    try {
      await stop();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="timer-bar" role="region" aria-label="Running timer">
      <div className="timer-bar-inner">
        <span className="pulse" aria-hidden="true" />
        <div className="timer-task">
          <span className="timer-label">Tracking since {timeOfDay(active.startedAt)}</span>
          <strong>{active.taskTitle}</strong>
        </div>
        <span className="timer-clock" aria-live="off">{clock(elapsed)}</span>
        <button type="button" className="btn btn-stop" onClick={onStop} disabled={busy}>
          <StopIcon /> Stop
        </button>
      </div>
      {error && <p className="form-error timer-error">{error}</p>}
    </div>
  );
}

export function StopIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <rect x="3" y="3" width="10" height="10" rx="2" fill="currentColor" />
    </svg>
  );
}

export function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path d="M4 2.8v10.4a.8.8 0 0 0 1.2.7l8.4-5.2a.8.8 0 0 0 0-1.4L5.2 2.1a.8.8 0 0 0-1.2.7Z" fill="currentColor" />
    </svg>
  );
}
