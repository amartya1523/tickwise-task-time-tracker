import request from 'supertest';
import { createDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

export async function setup() {
  const db = await createDb({ memory: true });
  const app = createApp({ db });
  return { db, app };
}

let counter = 0;

/** Signs up a fresh user and returns a supertest agent that keeps the cookie. */
export async function signedInAgent(app, overrides = {}) {
  counter += 1;
  const agent = request.agent(app);
  const body = {
    name: 'Test User',
    email: `user${counter}-${Date.now()}@example.com`,
    password: 'secret123',
    ...overrides,
  };
  const res = await agent.post('/api/auth/signup').send(body);
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user, credentials: body };
}
