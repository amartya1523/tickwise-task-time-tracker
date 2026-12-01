import { useState } from 'react';
import { api } from '../api/client.js';
import { toLocalInput } from '../utils/format.js';
import Modal from './Modal.jsx';

/** Add a manual time entry, or edit an existing one when `log` is given. */
export default function LogFormModal({ log, tasks, onClose, onSaved }) {
  const now = new Date();
  const [form, setForm] = useState({
    taskId: log?.taskId ?? tasks.find((t) => t.status !== 'completed')?.id ?? tasks[0]?.id ?? '',
    startedAt: toLocalInput(log?.startedAt ?? new Date(now - 30 * 60_000)),
    endedAt: log?.endedAt ? toLocalInput(log.endedAt) : log ? '' : toLocalInput(now),
    note: log?.note ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const running = log && !log.endedAt;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = {
      startedAt: new Date(form.startedAt).toISOString(),
      note: form.note,
    };
    if (form.endedAt) body.endedAt = new Date(form.endedAt).toISOString();
    try {
      const res = log ? await api.updateLog(log.id, body) : await api.createLog({ ...body, taskId: form.taskId });
      onSaved(res.log);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
      setSaving(false);
    }
  };

  return (
    <Modal title={log ? 'Edit time entry' : 'Add time manually'} onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Task</span>
          <select value={form.taskId} onChange={set('taskId')} disabled={!!log} required>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </label>
        <div className="draft-row">
          <label className="field">
            <span>Start</span>
            <input type="datetime-local" value={form.startedAt} onChange={set('startedAt')} required />
          </label>
          <label className="field">
            <span>End</span>
            <input
              type="datetime-local"
              value={form.endedAt}
              onChange={set('endedAt')}
              required={!running}
              disabled={running}
              placeholder={running ? 'Running' : ''}
            />
            {running && <span className="hint">Still running. Stop it from the timer bar.</span>}
          </label>
        </div>
        <label className="field">
          <span>Note (optional)</span>
          <input value={form.note} onChange={set('note')} maxLength={500} placeholder="What did you work on?" />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="draft-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !form.taskId}>
            {saving ? 'Saving…' : log ? 'Save changes' : 'Add entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
