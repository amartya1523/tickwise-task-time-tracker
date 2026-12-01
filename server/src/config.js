const isProd = process.env.NODE_ENV === 'production';

const jwtSecret = process.env.JWT_SECRET || (isProd ? null : 'dev-only-secret-change-me');
if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production');
}

export const config = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL || '',
  // Local data dir for the embedded Postgres (PGlite) used when DATABASE_URL is empty.
  pgliteDir: process.env.PGLITE_DIR || './.pgdata',
  jwtSecret,
  jwtTtlSeconds: 60 * 60 * 24 * 7,
  cookieName: 'tw_session',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};
