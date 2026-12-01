import { useState } from 'react';
import { api } from '../api/client.js';

const EMPTY = { title: '', description: '', priority: 'medium', dueDate: '' };

/**
 * Natural-language task entry. The rough note is turned into a suggested
 * title/description that the user can edit before saving.
 */
export default function TaskComposer({ onCreated }) {
  const [input, setInput] = useState('');
  const [draft, setDraft] = useState(null);
  const [source, setSource] = useState(null);
  const [state, setState] = useState('idle'); // idle | suggesting | saving
  const [error, setError] = useState('');

  const suggest = async (e) => {
    e.preventDefault();
    if (input.trim().length < 2) return;
    setState('suggesting');
    setError('');
    try {
      const { suggestion } = await api.suggestTask(input.trim());
      setDraft({ ...EMPTY, ...suggestion, dueDate: '' });
      setSource(suggestion.source);
    } catch (err) {
      setError(err.message);
    } finally {
      setState('idle');
    }
  };

  const useAsIs = () => {
    setDraft({ ...EMPTY, title: input.trim() });
    setSource(null);
  };

  const save = async (e) => {
    e.preventDefault();
    setState('saving');
    setError('');
    try {
      const { task } = await api.createTask({
        title: draft.title,
        description: draft.description,
        priority: draft.priority,
        dueDate: draft.dueDate || null,
        originalInput: input.trim() || undefined,
      });
      onCreated(task);
      setInput('');
      setDraft(null);
    } catch (err) {
      setError(err.details?.[0]?.message || err.message);
    } finally {
      setState('idle');
    }
  };

  const set = (key) => (e) => setDraft({ ...draft, [key]: e.target.value });

  return (
    <section className="card composer" aria-label="Add a task">
      {!draft ? (
        <form className="composer-row" onSubmit={suggest}>
          <input
            className="composer-input"
            placeholder='What needs doing? e.g. "follow up with designer"'
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={300}
            aria-label="Describe a task"
          />
          <button type="submit" className="btn btn-primary" disabled={state !== 'idle' || input.trim().length < 2}>
            <SparkIcon /> {state === 'suggesting' ? 'Thinking…' : 'Suggest'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={useAsIs} disabled={!input.trim()}>
            Add as is
          </button>
        </form>
      ) : (
        <form className="draft" onSubmit={save}>
          <div className="draft-head">
            <span className="muted small">
              {source === 'ai' ? 'AI suggestion' : source === 'rules' ? 'Suggested from your note' : 'New task'} · edit anything before saving
            </span>
            {input && <span className="chip">“{input}”</span>}
          </div>
          <label className="field">
            <span>Title</span>
            <input value={draft.title} onChange={set('title')} maxLength={120} required autoFocus />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea rows={2} value={draft.description} onChange={set('description')} maxLength={2000} />
          </label>
          <div className="draft-row">
            <label className="field">
              <span>Priority</span>
              <select value={draft.priority} onChange={set('priority')}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="field">
              <span>Due date (optional)</span>
              <input type="date" value={draft.dueDate} onChange={set('dueDate')} />
            </label>
          </div>
          <div className="draft-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
              Back
            </button>
            <button type="submit" className="btn btn-primary" disabled={state === 'saving' || !draft.title.trim()}>
              {state === 'saving' ? 'Saving…' : 'Save task'}
            </button>
          </div>
        </form>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4L8 1.5zm4.5 8l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z"
        fill="currentColor"
      />
    </svg>
  );
}
