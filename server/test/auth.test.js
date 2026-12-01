import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setup, signedInAgent } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.db.close());

describe('auth', () => {
  it('signs up, sets an httpOnly cookie and returns the user without the hash', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/signup')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/tw_session=.+HttpOnly/i);
  });

  it('rejects a duplicate email regardless of case', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/signup')
      .send({ name: 'Asha 2', email: 'ASHA@example.com', password: 'secret123' });
    expect(res.status).toBe(409);
  });

  it('validates signup input with field-level details', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/signup')
      .send({ name: 'A', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    const fields = res.body.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('logs in with correct credentials and rejects wrong ones', async () => {
    const ok = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'secret123' });
    expect(ok.status).toBe(200);

    const bad = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'asha@example.com', password: 'wrongpass1' });
    expect(bad.status).toBe(401);

    const unknown = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'secret123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error).toBe(bad.body.error);
  });

  it('protects /me and clears the session on logout', async () => {
    expect((await request(ctx.app).get('/api/auth/me')).status).toBe(401);

    const { agent, user } = await signedInAgent(ctx.app);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(user.id);

    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(ctx.app)
      .get('/api/auth/me')
      .set('Cookie', 'tw_session=eyJhbGciOiJIUzI1NiJ9.e30.bad');
    expect(res.status).toBe(401);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
  });
});
