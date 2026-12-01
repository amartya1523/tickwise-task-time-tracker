import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAsync } from '../hooks/useAsync.js';
import { useTimer } from '../context/TimerContext.jsx';
import TaskComposer from '../components/TaskComposer.jsx';
import TaskItem from '../components/TaskItem.jsx';
import EditTaskModal from '../components/EditTaskModal.jsx';
import Spinner from '../components/Spinner.jsx';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export default function TasksPage() {
  const { revision, notifyChange } = useTimer();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(id);
  }, [search]);

  const { data, error, loading, reload, setData } = useAsync(
    () => api.listTasks({ status, q }).then((r) => r.tasks),
    [status, q, revision],
  );
  const tasks = data ?? [];

  const replace = (task) => setData((list) => (list ?? []).map((t) => (t.id === task.id ? task : t)));

  const onStatusChange = async (task, next) => {
    setActionError('');
    try {
      const { task: updated } = await api.updateTask(task.id, { status: next });
      replace(updated);
      if (status && status !== next) reload();
      // Completing a task stops its timer on the server; resync the timer bar.
      if (next === 'completed' && task.isTracking) notifyChange();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const onDelete = async (task) => {
    if (!window.confirm(`Delete "${task.title}" and its time logs?`)) return;
    setActionError('');
    try {
      await api.deleteTask(task.id);
      setData((list) => list.filter((t) => t.id !== task.id));
      if (task.isTracking) notifyChange();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tasks</h1>
          <p className="muted">Write it the way you think it. Tickwise tidies it up.</p>
        </div>
      </header>

      <TaskComposer onCreated={() => reload()} />

      <div className="toolbar">
        <div className="segmented" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button
              key={f.value || 'all'}
              type="button"
              role="tab"
              aria-selected={status === f.value}
              className={status === f.value ? 'active' : ''}
              onClick={() => setStatus(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search"
          placeholder="Search tasks"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search tasks"
        />
      </div>

      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {error && <p className="form-error" role="alert">{error.message}</p>}

      {loading && !data ? (
        <Spinner />
      ) : tasks.length === 0 ? (
        <div className="empty">
          <p>{q || status ? 'No tasks match this filter.' : 'No tasks yet. Add your first one above.'}</p>
        </div>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              onStatusChange={onStatusChange}
              onEdit={setEditing}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}

      {editing && (
        <EditTaskModal
          task={editing}
          onClose={() => setEditing(null)}
          onSaved={(task) => {
            setEditing(null);
            replace(task);
            if (editing.isTracking && task.status === 'completed') notifyChange();
            else reload();
          }}
        />
      )}
    </div>
  );
}
