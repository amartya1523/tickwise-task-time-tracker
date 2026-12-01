import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setup, signedInAgent } from './helpers.js';
import { ruleBasedSuggestion } from '../src/services/taskSuggester.js';

let ctx;
let alice;
let bob;

beforeAll(async () => {
  ctx = await setup();
  alice = await signedInAgent(ctx.app, { name: 'Alice' });
  bob = await signedInAgent(ctx.app, { name: 'Bob' });
});
afterAll(() => ctx.db.close());

describe('tasks', () => {
  it('requires auth', async () => {
    expect((await request(ctx.app).get('/api/tasks')).status).toBe(401);
    expect((await request(ctx.app).post('/api/tasks').send({ title: 'x' })).status).toBe(401);
  });

  it('creates, reads, updates and deletes a task', async () => {
    const created = await alice.agent.post('/api/tasks').send({
      title: 'Follow up with UI Designer',
      description: 'Confirm wireframe delivery status.',
      dueDate: '2026-12-05',
      originalInput: 'follow up with designer',
    });
    expect(created.status).toBe(201);
    const task = created.body.task;
    expect(task).toMatchObject({
      status: 'pending',
      priority: 'medium',
      dueDate: '2026-12-05',
      totalSeconds: 0,
      isTracking: false,
    });

    const fetched = await alice.agent.get(`/api/tasks/${task.id}`);
    expect(fetched.body.task.title).toBe('Follow up with UI Designer');

    const started = await alice.agent.patch(`/api/tasks/${task.id}`).send({ status: 'in_progress' });
    expect(started.body.task.status).toBe('in_progress');
    expect(started.body.task.completedAt).toBeNull();

    const done = await alice.agent.patch(`/api/tasks/${task.id}`).send({ status: 'completed' });
    expect(done.body.task.completedAt).toBeTruthy();

    const reopened = await alice.agent.patch(`/api/tasks/${task.id}`).send({ status: 'pending' });
    expect(reopened.body.task.completedAt).toBeNull();

    expect((await alice.agent.delete(`/api/tasks/${task.id}`)).status).toBe(204);
    expect((await alice.agent.get(`/api/tasks/${task.id}`)).status).toBe(404);
  });

  it('isolates tasks between users', async () => {
    const { body } = await alice.agent.post('/api/tasks').send({ title: 'Alice only' });
    const id = body.task.id;

    const bobList = await bob.agent.get('/api/tasks');
    expect(bobList.body.tasks.find((t) => t.id === id)).toBeUndefined();
    expect((await bob.agent.get(`/api/tasks/${id}`)).status).toBe(404);
    expect((await bob.agent.patch(`/api/tasks/${id}`).send({ title: 'hacked' })).status).toBe(404);
    expect((await bob.agent.delete(`/api/tasks/${id}`)).status).toBe(404);

    const still = await alice.agent.get(`/api/tasks/${id}`);
    expect(still.body.task.title).toBe('Alice only');
  });

  it('filters by status and search text', async () => {
    const { agent } = await signedInAgent(ctx.app);
    await agent.post('/api/tasks').send({ title: 'Write report', status: 'completed' });
    await agent.post('/api/tasks').send({ title: 'Call vendor' });
    await agent.post('/api/tasks').send({ title: '100% coverage' });

    const done = await agent.get('/api/tasks?status=completed');
    expect(done.body.tasks.map((t) => t.title)).toEqual(['Write report']);

    const search = await agent.get('/api/tasks?q=vendor');
    expect(search.body.tasks.map((t) => t.title)).toEqual(['Call vendor']);

    const literal = await agent.get('/api/tasks?q=%25');
    expect(literal.body.tasks.map((t) => t.title)).toEqual(['100% coverage']);
  });

  it('validates input and ids', async () => {
    expect((await alice.agent.post('/api/tasks').send({ title: '' })).status).toBe(400);
    expect((await alice.agent.post('/api/tasks').send({ title: 'x', status: 'done' })).status).toBe(400);
    expect((await alice.agent.post('/api/tasks').send({ title: 'x', dueDate: '05/12/2026' })).status).toBe(400);
    expect((await alice.agent.get('/api/tasks/not-a-uuid')).status).toBe(400);
    expect((await alice.agent.get('/api/tasks?status=weird')).status).toBe(400);

    const { body } = await alice.agent.post('/api/tasks').send({ title: 'x' });
    expect((await alice.agent.patch(`/api/tasks/${body.task.id}`).send({})).status).toBe(400);
  });

  it('suggests a structured task from natural language', async () => {
    const res = await alice.agent.post('/api/tasks/suggest').send({ input: 'follow up with designer asap' });
    expect(res.status).toBe(200);
    expect(res.body.suggestion.title).toBe('Follow up with Designer');
    expect(res.body.suggestion.priority).toBe('high');
    expect(res.body.suggestion.source).toBe('rules');
  });
});

describe('rule based suggestions', () => {
  it('keeps acronyms and picks a description by verb', () => {
    const s = ruleBasedSuggestion('review PR 42 for API changes');
    expect(s.title).toBe('Review PR 42 for API Changes');
    expect(s.description).toMatch(/feedback/);
    expect(s.priority).toBe('medium');
  });

  it('detects low priority', () => {
    expect(ruleBasedSuggestion('maybe clean the garage someday').priority).toBe('low');
  });
});
