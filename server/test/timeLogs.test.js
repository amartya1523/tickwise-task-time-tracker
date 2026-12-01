import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setup, signedInAgent } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await setup();
});
afterAll(() => ctx.db.close());

const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const HOUR = 3600_000;

async function newTask(agent, title = 'Task') {
  const { body } = await agent.post('/api/tasks').send({ title });
  return body.task;
}

describe('time tracking', () => {
  it('starts and stops a session, moving a pending task to in progress', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const task = await newTask(agent);

    expect((await agent.get('/api/time-logs/active')).body.log).toBeNull();

    const started = await agent.post('/api/time-logs/start').send({ taskId: task.id });
    expect(started.status).toBe(201);
    expect(started.body.log).toMatchObject({ taskId: task.id, endedAt: null });

    const active = await agent.get('/api/time-logs/active');
    expect(active.body.log.id).toBe(started.body.log.id);
    expect(active.body.serverTime).toBeTruthy();

    const t = await agent.get(`/api/tasks/${task.id}`);
    expect(t.body.task).toMatchObject({ status: 'in_progress', isTracking: true });

    const stopped = await agent.post(`/api/time-logs/${started.body.log.id}/stop`);
    expect(stopped.status).toBe(200);
    expect(stopped.body.log.endedAt).toBeTruthy();

    const again = await agent.post(`/api/time-logs/${started.body.log.id}/stop`);
    expect(again.status).toBe(409);
  });

  it('keeps only one timer running and switches tasks', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const a = await newTask(agent, 'A');
    const b = await newTask(agent, 'B');

    const first = await agent.post('/api/time-logs/start').send({ taskId: a.id });
    const same = await agent.post('/api/time-logs/start').send({ taskId: a.id });
    expect(same.status).toBe(200);
    expect(same.body.log.id).toBe(first.body.log.id);

    const second = await agent.post('/api/time-logs/start').send({ taskId: b.id });
    expect(second.status).toBe(201);
    expect(second.body.stoppedLogId).toBe(first.body.log.id);

    const logs = await agent.get('/api/time-logs');
    expect(logs.body.logs.filter((l) => l.endedAt === null)).toHaveLength(1);
  });

  it('refuses to track a completed task', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const { body } = await agent.post('/api/tasks').send({ title: 'Done', status: 'completed' });
    const res = await agent.post('/api/time-logs/start').send({ taskId: body.task.id });
    expect(res.status).toBe(409);
  });

  it('stops the running timer when its task is completed', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const task = await newTask(agent);
    await agent.post('/api/time-logs/start').send({ taskId: task.id });
    await agent.patch(`/api/tasks/${task.id}`).send({ status: 'completed' });
    expect((await agent.get('/api/time-logs/active')).body.log).toBeNull();
  });

  it('supports manual entries, edits, deletes and per-task totals', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const task = await newTask(agent);

    const created = await agent
      .post('/api/time-logs')
      .send({ taskId: task.id, startedAt: iso(3 * HOUR), endedAt: iso(2 * HOUR), note: 'deep work' });
    expect(created.status).toBe(201);
    expect(created.body.log.durationSeconds).toBe(3600);

    await agent
      .post('/api/time-logs')
      .send({ taskId: task.id, startedAt: iso(HOUR), endedAt: iso(HOUR / 2) });

    const t = await agent.get(`/api/tasks/${task.id}`);
    expect(t.body.task.totalSeconds).toBe(5400);
    expect(t.body.task.finishedSeconds).toBe(5400);

    const edited = await agent
      .patch(`/api/time-logs/${created.body.log.id}`)
      .send({ note: 'edited' });
    expect(edited.body.log.note).toBe('edited');

    const bad = await agent
      .patch(`/api/time-logs/${created.body.log.id}`)
      .send({ endedAt: iso(4 * HOUR) });
    expect(bad.status).toBe(400);

    const filtered = await agent.get(`/api/time-logs?taskId=${task.id}`);
    expect(filtered.body.logs).toHaveLength(2);

    expect((await agent.delete(`/api/time-logs/${created.body.log.id}`)).status).toBe(204);
    expect((await agent.get(`/api/tasks/${task.id}`)).body.task.totalSeconds).toBe(1800);
  });

  it('validates manual entries', async () => {
    const { agent } = await signedInAgent(ctx.app);
    const task = await newTask(agent);
    const send = (body) => agent.post('/api/time-logs').send({ taskId: task.id, ...body });

    expect((await send({ startedAt: iso(HOUR), endedAt: iso(2 * HOUR) })).status).toBe(400);
    expect((await send({ startedAt: iso(HOUR), endedAt: new Date(Date.now() + 5 * HOUR).toISOString() })).status).toBe(400);
    expect((await send({ startedAt: iso(30 * HOUR), endedAt: iso(HOUR) })).status).toBe(400);
    expect((await send({ startedAt: 'yesterday', endedAt: iso(HOUR) })).status).toBe(400);
  });

  it("never exposes or touches another user's logs", async () => {
    const owner = await signedInAgent(ctx.app);
    const other = await signedInAgent(ctx.app);
    const task = await newTask(owner.agent);
    const { body } = await owner.agent.post('/api/time-logs/start').send({ taskId: task.id });
    const logId = body.log.id;

    expect((await other.agent.post('/api/time-logs/start').send({ taskId: task.id })).status).toBe(404);
    expect((await other.agent.post(`/api/time-logs/${logId}/stop`)).status).toBe(404);
    expect((await other.agent.patch(`/api/time-logs/${logId}`).send({ note: 'x' })).status).toBe(404);
    expect((await other.agent.delete(`/api/time-logs/${logId}`)).status).toBe(404);
    expect((await other.agent.get('/api/time-logs')).body.logs).toHaveLength(0);
    expect((await request(ctx.app).get('/api/time-logs')).status).toBe(401);
  });
});
