import { notFound } from '../utils/httpError.js';
import { suggestTask } from '../services/taskSuggester.js';

// Every task comes back with the time tracked on it (finished sessions plus a
// running one, if any). Dates are formatted in SQL to avoid timezone shifts.
const TASK_COLUMNS = `
  t.id, t.title, t.description, t.status, t.priority,
  to_char(t.due_date, 'YYYY-MM-DD') AS "dueDate",
  t.original_input AS "originalInput",
  t.completed_at AS "completedAt",
  t.created_at AS "createdAt",
  t.updated_at AS "updatedAt",
  COALESCE((
    SELECT SUM(EXTRACT(EPOCH FROM (COALESCE(l.ended_at, now()) - l.started_at)))
    FROM time_logs l WHERE l.task_id = t.id
  ), 0)::int AS "totalSeconds",
  COALESCE((
    SELECT SUM(EXTRACT(EPOCH FROM (l.ended_at - l.started_at)))
    FROM time_logs l WHERE l.task_id = t.id AND l.ended_at IS NOT NULL
  ), 0)::int AS "finishedSeconds",
  EXISTS (
    SELECT 1 FROM time_logs l WHERE l.task_id = t.id AND l.ended_at IS NULL
  ) AS "isTracking"`;

async function findOwnedTask(db, userId, taskId) {
  const { rows } = await db.query(
    `SELECT ${TASK_COLUMNS} FROM tasks t WHERE t.id = $1 AND t.user_id = $2`,
    [taskId, userId],
  );
  // Same 404 for "missing" and "belongs to someone else" so ids can't be probed.
  if (!rows[0]) throw notFound('Task not found');
  return rows[0];
}

export async function suggest(req, res) {
  const suggestion = await suggestTask(req.valid.body.input);
  res.json({ suggestion });
}

export async function listTasks(req, res) {
  const { status, q } = req.valid.query;
  const params = [req.user.id];
  let where = 't.user_id = $1';
  if (status) {
    params.push(status);
    where += ` AND t.status = $${params.length}`;
  }
  if (q) {
    params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`);
    where += ` AND (t.title ILIKE $${params.length} OR t.description ILIKE $${params.length})`;
  }

  const { rows } = await req.app.locals.db.query(
    `SELECT ${TASK_COLUMNS} FROM tasks t WHERE ${where}
     ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END,
              t.created_at DESC`,
    params,
  );
  res.json({ tasks: rows });
}

export async function getTask(req, res) {
  const task = await findOwnedTask(req.app.locals.db, req.user.id, req.valid.params.id);
  res.json({ task });
}

export async function createTask(req, res) {
  const { title, description, status, priority, dueDate, originalInput } = req.valid.body;
  const { db } = req.app.locals;
  const { rows } = await db.query(
    `INSERT INTO tasks (user_id, title, description, status, priority, due_date, original_input, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $4 = 'completed' THEN now() END)
     RETURNING id`,
    [req.user.id, title, description, status, priority, dueDate, originalInput ?? null],
  );
  res.status(201).json({ task: await findOwnedTask(db, req.user.id, rows[0].id) });
}

const UPDATABLE = {
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'due_date',
};

export async function updateTask(req, res) {
  const { db } = req.app.locals;
  const { id } = req.valid.params;
  const changes = req.valid.body;

  const sets = [];
  const params = [id, req.user.id];
  for (const [key, column] of Object.entries(UPDATABLE)) {
    if (changes[key] === undefined) continue;
    params.push(changes[key]);
    sets.push(`${column} = $${params.length}`);
  }
  if (changes.status) {
    // Track when a task was finished; reopening clears it.
    sets.push(`completed_at = CASE WHEN status = 'completed' AND $${params.length} = 'completed'
      THEN completed_at WHEN $${params.length} = 'completed' THEN now() ELSE NULL END`);
  }
  sets.push('updated_at = now()');

  const { rows } = await db.query(
    `UPDATE tasks SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING id`,
    params,
  );
  if (!rows[0]) throw notFound('Task not found');

  // Completing a task stops its running timer.
  if (changes.status === 'completed') {
    await db.query(
      'UPDATE time_logs SET ended_at = now() WHERE task_id = $1 AND user_id = $2 AND ended_at IS NULL',
      [id, req.user.id],
    );
  }

  res.json({ task: await findOwnedTask(db, req.user.id, id) });
}

export async function deleteTask(req, res) {
  const { rows } = await req.app.locals.db.query(
    'DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.valid.params.id, req.user.id],
  );
  if (!rows[0]) throw notFound('Task not found');
  res.status(204).end();
}
