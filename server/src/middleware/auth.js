import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { unauthorized } from '../utils/httpError.js';

export function signSession(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: config.jwtTtlSeconds });
}

export function setSessionCookie(res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: config.jwtTtlSeconds * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.cookieName, { path: '/' });
}

/**
 * Rejects the request unless it carries a valid session cookie and the user
 * still exists. Sets req.user = { id, name, email }.
 */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[config.cookieName];
  if (!token) return next(unauthorized());

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return next(unauthorized('Session expired, please log in again'));
  }

  const { rows } = await req.app.locals.db.query(
    'SELECT id, name, email FROM users WHERE id = $1',
    [payload.sub],
  );
  if (!rows[0]) return next(unauthorized('Account no longer exists'));

  req.user = rows[0];
  next();
}
