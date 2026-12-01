import { useState } from 'react';
import { api } from '../api/client.js';
import { STATUS_LABELS } from '../utils/format.js';
import Modal from './Modal.jsx';

export default function EditTaskModal({ task, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { task: updated } = await api.updateTask(task.id, { ...form, dueDate: form.dueDate || null });
      onSaved(updated);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit task" onClose={onClose}>
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>Title</span>
          <input value={form.title} onChange={set('title')} maxLength={120} required />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea rows={4} value={form.description} onChange={set('description')} maxLength={2000} />
        </label>
        <div className="draft-row three">
          <label className="field">
            <span>Status</span>
            <select value={form.status} onChange={set('status')}>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Priority</span>
            <select value={form.priority} onChange={set('priority')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label className="field">
            <span>Due date</span>
            <input type="date" value={form.dueDate} onChange={set('dueDate')} />
          </label>
        </div>
        {task.originalInput && (
          <p className="muted small">Created from: “{task.originalInput}”</p>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="draft-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !form.title.trim()}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
