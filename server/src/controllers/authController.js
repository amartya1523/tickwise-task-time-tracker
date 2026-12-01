import bcrypt from 'bcryptjs';
import { conflict, unauthorized } from '../utils/httpError.js';
import { clearSessionCookie, setSessionCookie, signSession } from '../middleware/auth.js';

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown, so response time does not leak
// whether an account exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

export async function signup(req, res) {
  const { name, email, password } = req.valid.body;
  const { db } = req.app.locals;

  const existing = await db.query('SELECT 1 FROM users WHERE lower(email) = $1', [email]);
  if (existing.rows.length) throw conflict('An account with this email already exists');

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     RETURNING id, name, email`,
    [name, email, hash],
  );

  setSessionCookie(res, signSession(rows[0].id));
  res.status(201).json({ user: rows[0] });
}

export async function login(req, res) {
  const { email, password } = req.valid.body;
  const { rows } = await req.app.locals.db.query(
    'SELECT id, name, email, password_hash FROM users WHERE lower(email) = $1',
    [email],
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized('Incorrect email or password');

  setSessionCookie(res, signSession(user.id));
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
}

export function logout(_req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

export function me(req, res) {
  res.json({ user: req.user });
}
