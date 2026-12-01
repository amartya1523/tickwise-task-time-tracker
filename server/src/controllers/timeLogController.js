import { HttpError, conflict, notFound } from '../utils/httpError.js';

const LOG_COLUMNS = `
  l.id, l.task_id AS "taskId", t.title AS "taskTitle", t.status AS "taskStatus",
  l.started_at AS "startedAt", l.ended_at AS "endedAt", l.note,
  EXTRACT(EPOCH FROM (COALESCE(l.ended_at, now()) - l.started_at))::int AS "durationSeconds"`;

async function findOwnedLog(db, userId, logId) {
  const { rows } = await db.query(
    `SELECT ${LOG_COLUMNS} FROM time_logs l JOIN tasks t ON t.id = l.task_id
     WHERE l.id = $1 AND l.user_id = $2`,
    [logId, userId],
  );
  if (!rows[0]) throw notFound('Time log not found');
  return rows[0];
}

async function assertOwnedTask(db, userId, taskId) {
  const { rows } = await db.query('SELECT id, status FROM tasks WHERE id = $1 AND user_id = $2', [
    taskId,
    userId,
  ]);
  if (!rows[0]) throw notFound('Task not found');
  return rows[0];
}

export async function getActive(req, res) {
  const { rows } = await req.app.locals.db.query(
    `SELECT ${LOG_COLUMNS} FROM time_logs l JOIN tasks t ON t.id = l.task_id
     WHERE l.user_id = $1 AND l.ended_at IS NULL`,
    [req.user.id],
  );
  res.json({ log: rows[0] ?? null, serverTime: new Date().toISOString() });
}

/**
 * Starts a timer. Only one timer runs per user: starting a new one stops the
 * previous session first (like switching tasks in a stopwatch app).
 */
export async function start(req, res) {
  const { db } = req.app.locals;
  const { taskId, note } = req.valid.body;
  const task = await assertOwnedTask(db, req.user.id, taskId);
  if (task.status === 'completed') {
    throw conflict('This task is completed. Move it back to In Progress to track more time.');
  }

  const running = await db.query(
    'SELECT id, task_id AS "taskId" FROM time_logs WHERE user_id = $1 AND ended_at IS NULL',
    [req.user.id],
  );
  const current = running.rows[0];
  if (current?.taskId === taskId) {
    // Start pressed again on the running task: keep the same session going.
    return res.json({ log: await findOwnedLog(db, req.user.id, current.id), stoppedLogId: null });
  }
  if (current) {
    await db.query('UPDATE time_logs SET ended_at = now() WHERE id = $1 AND ended_at IS NULL', [
      current.id,
    ]);
  }

  let inserted;
  try {
    inserted = await db.query(
      `INSERT INTO time_logs (user_id, task_id, note) VALUES ($1, $2, $3) RETURNING id`,
      [req.user.id, taskId, note],
    );
  } catch (err) {
    if (err.code === '23505') throw conflict('A timer is already running');
    throw err;
  }

  if (task.status === 'pending') {
    await db.query(`UPDATE tasks SET status = 'in_progress', updated_at = now() WHERE id = $1`, [taskId]);
  }

  res.status(201).json({
    log: await findOwnedLog(db, req.user.id, inserted.rows[0].id),
    stoppedLogId: current?.id ?? null,
  });
}

export async function stop(req, res) {
  const { db } = req.app.locals;
  const { id } = req.valid.params;
  const { rows } = await db.query(
    `UPDATE time_logs SET ended_at = now()
     WHERE id = $1 AND user_id = $2 AND ended_at IS NULL RETURNING id`,
    [id, req.user.id],
  );
  if (!rows[0]) {
    await findOwnedLog(db, req.user.id, id); // 404 if it isn't ours
    throw conflict('This timer is already stopped');
  }
  res.json({ log: await findOwnedLog(db, req.user.id, id) });
}

export async function listLogs(req, res) {
  const { taskId, from, to, limit } = req.valid.query;
  const params = [req.user.id];
  let where = 'l.user_id = $1';
  if (taskId) {
    params.push(taskId);
    where += ` AND l.task_id = $${params.length}`;
  }
  if (from) {
    params.push(from);
    where += ` AND COALESCE(l.ended_at, now()) >= $${params.length}`;
  }
  if (to) {
    params.push(to);
    where += ` AND l.started_at < $${params.length}`;
  }
  params.push(limit);

  const { rows } = await req.app.locals.db.query(
    `SELECT ${LOG_COLUMNS} FROM time_logs l JOIN tasks t ON t.id = l.task_id
     WHERE ${where} ORDER BY l.started_at DESC LIMIT $${params.length}`,
    params,
  );
  res.json({ logs: rows });
}

export async function createLog(req, res) {
  const { db } = req.app.locals;
  const { taskId, startedAt, endedAt, note } = req.valid.body;
  await assertOwnedTask(db, req.user.id, taskId);

  const { rows } = await db.query(
    `INSERT INTO time_logs (user_id, task_id, started_at, ended_at, note)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [req.user.id, taskId, startedAt, endedAt, note],
  );
  res.status(201).json({ log: await findOwnedLog(db, req.user.id, rows[0].id) });
}

export async function updateLog(req, res) {
  const { db } = req.app.locals;
  const { id } = req.valid.params;
  const { startedAt, endedAt, note } = req.valid.body;

  const sets = [];
  const params = [id, req.user.id];
  for (const [column, value] of [
    ['started_at', startedAt],
    ['ended_at', endedAt],
    ['note', note],
  ]) {
    if (value === undefined) continue;
    params.push(value);
    sets.push(`${column} = $${params.length}`);
  }

  try {
    const { rows } = await db.query(
      `UPDATE time_logs SET ${sets.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING id`,
      params,
    );
    if (!rows[0]) throw notFound('Time log not found');
  } catch (err) {
    if (err.code === '23514') throw new HttpError(400, 'End time must be after start time');
    throw err;
  }
  res.json({ log: await findOwnedLog(db, req.user.id, id) });
}

export async function deleteLog(req, res) {
  const { rows } = await req.app.locals.db.query(
    'DELETE FROM time_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.valid.params.id, req.user.id],
  );
  if (!rows[0]) throw notFound('Time log not found');
  res.status(204).end();
}
