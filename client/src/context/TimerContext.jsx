import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { clock } from '../utils/format.js';

const TimerContext = createContext(null);

/**
 * Holds the single running session. The server owns the start time, so the
 * timer survives reloads and other tabs; we only correct for clock skew
 * between this device and the server.
 */
export function TimerProvider({ children }) {
  const [active, setActive] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  // Bumped whenever tracking changes so lists and summaries can refetch.
  const [revision, setRevision] = useState(0);
  const skew = useRef(0);

  const refresh = useCallback(async () => {
    const { log, serverTime } = await api.activeLog();
    skew.current = Date.parse(serverTime) - Date.now();
    setActive(log);
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
    const onFocus = () => refresh().catch(() => {});
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const elapsed = active ? (now + skew.current - Date.parse(active.startedAt)) / 1000 : 0;

  useEffect(() => {
    document.title = active ? `${clock(elapsed)} · ${active.taskTitle} — Tickwise` : 'Tickwise';
  }, [active, elapsed]);

  const start = useCallback(async (taskId) => {
    setBusy(true);
    try {
      const { log } = await api.startTimer(taskId);
      setActive(log);
      setNow(Date.now());
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }, []);

  const stop = useCallback(async () => {
    if (!active) return;
    setBusy(true);
    try {
      await api.stopTimer(active.id);
    } catch (err) {
      if (err.status !== 409 && err.status !== 404) throw err; // already stopped elsewhere
    } finally {
      setActive(null);
      setRevision((r) => r + 1);
      setBusy(false);
    }
  }, [active]);

  const notifyChange = useCallback(() => {
    setRevision((r) => r + 1);
    refresh().catch(() => {});
  }, [refresh]);

  const value = useMemo(
    () => ({ active, elapsed, busy, revision, start, stop, notifyChange }),
    [active, elapsed, busy, revision, start, stop, notifyChange],
  );
  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside TimerProvider');
  return ctx;
}
