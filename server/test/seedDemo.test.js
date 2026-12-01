import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setup } from './helpers.js';
import { DEMO_USER, seedDemo } from '../src/db/seedDemo.js';

let ctx;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.db.close());

describe('demo seed', () => {
  it('creates a usable demo account once', async () => {
    expect(await seedDemo(ctx.db)).toBe(true);
    expect(await seedDemo(ctx.db)).toBe(false);

    const agent = request.agent(ctx.app);
    const login = await agent.post('/api/auth/login').send({ email: DEMO_USER.email, password: DEMO_USER.password });
    expect(login.status).toBe(200);

    const { body } = await agent.get('/api/tasks');
    expect(body.tasks).toHaveLength(7);
    expect(body.tasks.some((t) => t.totalSeconds > 0)).toBe(true);

    const week = await agent.get('/api/summary/weekly?tz=Asia/Kolkata');
    expect(week.body.totalSeconds).toBeGreaterThan(0);
    expect(week.body.completedCount).toBeGreaterThan(0);
  });
});
