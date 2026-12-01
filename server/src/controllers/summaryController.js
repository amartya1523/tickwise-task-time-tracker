import { todayIn } from '../validators/summary.js';

// Seconds of a session that fall inside [day_start, day_end). Sessions that
// cross midnight are split between the two days; running ones count up to now.
const OVERLAP = `GREATEST(0, EXTRACT(EPOCH FROM (
  LEAST(COALESCE(l.ended_at, now()), b.day_end) - GREATEST(l.started_at, b.day_start)
)))`;

const BOUNDS = `SELECT ($2::date)::timestamp AT TIME ZONE $3 AS day_start,
                       ($2::date + 1)::timestamp AT TIME ZONE $3 AS day_end`;

export async function daily(req, res) {
  const { db } = req.app.locals;
  const { tz } = req.valid.query;
  const date = req.valid.query.date ?? todayIn(tz);
  const params = [req.user.id, date, tz];

  const worked = await db.query(
    `WITH b AS (${BOUNDS})
     SELECT t.id, t.title, t.status, t.priority,
            SUM(${OVERLAP})::int AS seconds,
            COUNT(*)::int AS sessions
     FROM time_logs l
     JOIN tasks t ON t.id = l.task_id
     CROSS JOIN b
     WHERE l.user_id = $1
       AND l.started_at < b.day_end
       AND COALESCE(l.ended_at, now()) > b.day_start
     GROUP BY t.id
     ORDER BY seconds DESC`,
    params,
  );

  const completed = await db.query(
    `WITH b AS (${BOUNDS})
     SELECT t.id, t.title, t.priority, t.completed_at AS "completedAt"
     FROM tasks t CROSS JOIN b
     WHERE t.user_id = $1 AND t.status = 'completed'
       AND t.completed_at >= b.day_start AND t.completed_at < b.day_end
     ORDER BY t.completed_at DESC`,
    params,
  );

  // Open work is "as of now", which is what the user needs to plan the rest of the day.
  const open = await db.query(
    `SELECT id, title, status, priority, to_char(due_date, 'YYYY-MM-DD') AS "dueDate"
     FROM tasks WHERE user_id = $1 AND status IN ('in_progress', 'pending')
     ORDER BY CASE status WHEN 'in_progress' THEN 0 ELSE 1 END,
              CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
              created_at DESC`,
    [req.user.id],
  );

  const tasksWorkedOn = worked.rows;
  res.json({
    date,
    timeZone: tz,
    totalSeconds: tasksWorkedOn.reduce((sum, t) => sum + t.seconds, 0),
    sessionCount: tasksWorkedOn.reduce((sum, t) => sum + t.sessions, 0),
    tasksWorkedOn,
    completedTasks: completed.rows,
    inProgressTasks: open.rows.filter((t) => t.status === 'in_progress'),
    pendingTasks: open.rows.filter((t) => t.status === 'pending'),
  });
}

/** Seven days ending on `end`: tracked seconds and completed tasks per day. */
export async function weekly(req, res) {
  const { tz } = req.valid.query;
  const end = req.valid.query.end ?? todayIn(tz);

  const { rows } = await req.app.locals.db.query(
    `WITH days AS (
       SELECT d::date AS day,
              d::timestamp AT TIME ZONE $3 AS day_start,
              (d + interval '1 day')::timestamp AT TIME ZONE $3 AS day_end
       FROM generate_series($2::date - 6, $2::date, interval '1 day') AS d
     )
     SELECT to_char(b.day, 'YYYY-MM-DD') AS date,
            COALESCE((
              SELECT SUM(${OVERLAP}) FROM time_logs l
              WHERE l.user_id = $1 AND l.started_at < b.day_end
                AND COALESCE(l.ended_at, now()) > b.day_start
            ), 0)::int AS seconds,
            (SELECT COUNT(*) FROM tasks t
              WHERE t.user_id = $1 AND t.status = 'completed'
                AND t.completed_at >= b.day_start AND t.completed_at < b.day_end
            )::int AS completed
     FROM days b
     ORDER BY b.day`,
    [req.user.id, end, tz],
  );

  res.json({
    end,
    timeZone: tz,
    days: rows,
    totalSeconds: rows.reduce((s, d) => s + d.seconds, 0),
    completedCount: rows.reduce((s, d) => s + d.completed, 0),
  });
}
