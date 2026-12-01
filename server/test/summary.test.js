import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setup, signedInAgent } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.db.close());

describe('daily summary', () => {
  it('splits a session that crosses midnight in the user time zone', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const { body } = await agent.post('/api/tasks').send({ title: 'Late night' });

    // 23:30 -> 01:00 IST on 20/21 Nov
    await agent.post('/api/time-logs').send({
      taskId: body.task.id,
      startedAt: '2026-11-20T18:00:00Z',
      endedAt: '2026-11-20T19:30:00Z',
    });

    const day1 = await agent.get('/api/summary/daily?date=2026-11-20&tz=Asia/Kolkata');
    expect(day1.status).toBe(200);
    expect(day1.body.totalSeconds).toBe(1800);
    expect(day1.body.tasksWorkedOn[0]).toMatchObject({ title: 'Late night', seconds: 1800, sessions: 1 });

    const day2 = await agent.get('/api/summary/daily?date=2026-11-21&tz=Asia/Kolkata');
    expect(day2.body.totalSeconds).toBe(3600);

    // In UTC the whole session sits on the 20th.
    const utc = await agent.get('/api/summary/daily?date=2026-11-20&tz=UTC');
    expect(utc.body.totalSeconds).toBe(5400);
  });

  it("reports today's completed, in-progress and pending tasks", async () => {
    const { agent } = await signedInAgent(ctx.app);
    const make = (title) => agent.post('/api/tasks').send({ title }).then((r) => r.body.task);
    const done = await make('Ship it');
    const doing = await make('Building');
    await make('Later');

    await agent.post('/api/time-logs/start').send({ taskId: doing.id });
    await agent.patch(`/api/tasks/${done.id}`).send({ status: 'completed' });

    const res = await agent.get('/api/summary/daily?tz=UTC');
    expect(res.body.completedTasks.map((t) => t.title)).toEqual(['Ship it']);
    expect(res.body.inProgressTasks.map((t) => t.title)).toEqual(['Building']);
    expect(res.body.pendingTasks.map((t) => t.title)).toEqual(['Later']);
    expect(res.body.tasksWorkedOn.map((t) => t.title)).toEqual(['Building']);
  });

  it('validates date and time zone and requires auth', async () => {
    const { agent } = await signedInAgent(ctx.app);
    expect((await agent.get('/api/summary/daily?tz=Mars/Base')).status).toBe(400);
    expect((await agent.get('/api/summary/daily?date=20-11-2026')).status).toBe(400);
    expect((await request(ctx.app).get('/api/summary/daily')).status).toBe(401);
  });
});

describe('weekly summary', () => {
  it('returns seven days with tracked time', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const { body } = await agent.post('/api/tasks').send({ title: 'Weekly' });
    await agent.post('/api/time-logs').send({
      taskId: body.task.id,
      startedAt: '2026-11-18T10:00:00Z',
      endedAt: '2026-11-18T12:00:00Z',
    });

    const res = await agent.get('/api/summary/weekly?end=2026-11-20&tz=UTC');
    expect(res.status).toBe(200);
    expect(res.body.days).toHaveLength(7);
    expect(res.body.days[0].date).toBe('2026-11-14');
    expect(res.body.days.find((d) => d.date === '2026-11-18').seconds).toBe(7200);
    expect(res.body.totalSeconds).toBe(7200);
  });
});
