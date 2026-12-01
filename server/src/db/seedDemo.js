import bcrypt from 'bcryptjs';

export const DEMO_USER = { name: 'Demo Reviewer', email: 'demo@tickwise.app', password: 'demo1234' };

const TASKS = [
  ['Follow up with UI Designer', 'Send a Slack message to confirm wireframe delivery status.', 'in_progress', 'high', 1],
  ['Fix Login Redirect Bug', 'Users land on a blank page after login on Safari. Find the cause and ship a fix.', 'completed', 'high', null],
  ['Write Sprint Retro Notes', 'Summarise what went well, what did not and the action items.', 'completed', 'medium', null],
  ['Review PR for Payments API', 'Check validation, error codes and test coverage before approving.', 'in_progress', 'medium', 0],
  ['Plan Q1 Roadmap', 'Draft the top three goals and share with the team for feedback.', 'pending', 'medium', 3],
  ['Update Onboarding Docs', 'Add the new local setup steps and screenshots.', 'pending', 'low', 6],
  ['Call Vendor About Invoice', 'Confirm the corrected amount and expected payment date.', 'pending', 'high', -1],
];

// [taskIndex, daysAgo, startHour, minutes]
const SESSIONS = [
  [1, 6, 10, 95], [2, 6, 15, 40], [0, 5, 11, 30], [1, 5, 14, 120],
  [3, 4, 9, 60], [2, 4, 16, 45], [0, 3, 10, 25], [3, 3, 13, 80],
  [1, 2, 11, 70], [4, 2, 15, 35], [3, 1, 10, 110], [0, 1, 14, 20],
  [2, 1, 17, 30], [3, 0, 9, 50], [0, 0, 11, 15],
];

/**
 * Creates a demo account with a week of realistic data so reviewers can see
 * the summaries and charts filled in. Runs only if the account is missing.
 */
export async function seedDemo(db, { timeZone = 'Asia/Kolkata' } = {}) {
  const exists = await db.query('SELECT 1 FROM users WHERE lower(email) = $1', [DEMO_USER.email]);
  if (exists.rows.length) return false;

  const hash = await bcrypt.hash(DEMO_USER.password, 10);
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [DEMO_USER.name, DEMO_USER.email, hash],
  );
  const userId = rows[0].id;

  const taskIds = [];
  for (const [title, description, status, priority, dueInDays] of TASKS) {
    const res = await db.query(
      `INSERT INTO tasks (user_id, title, description, status, priority, due_date, created_at)
       VALUES ($1, $2, $3, $4, $5,
               CASE WHEN $6::int IS NULL THEN NULL ELSE (now() AT TIME ZONE $7)::date + $6::int END,
               now() - interval '7 days')
       RETURNING id`,
      [userId, title, description, status, priority, dueInDays, timeZone],
    );
    taskIds.push(res.rows[0].id);
  }

  for (const [taskIndex, daysAgo, hour, minutes] of SESSIONS) {
    // Local wall-clock time in the demo time zone, skipped if still in the future.
    await db.query(
      `INSERT INTO time_logs (user_id, task_id, started_at, ended_at)
       SELECT $1, $2, s, s + make_interval(mins => $6)
       FROM (SELECT (((now() AT TIME ZONE $3)::date - $4::int) + make_time($5, 0, 0)) AT TIME ZONE $3 AS s) x
       WHERE s + make_interval(mins => $6) < now()`,
      [userId, taskIds[taskIndex], timeZone, daysAgo, hour, minutes],
    );
  }

  // Completed tasks: finished after their last session.
  await db.query(
    `UPDATE tasks t SET completed_at = COALESCE(
       (SELECT MAX(ended_at) FROM time_logs l WHERE l.task_id = t.id), now() - interval '1 day')
     WHERE t.user_id = $1 AND t.status = 'completed'`,
    [userId],
  );
  return true;
}
