# Tickwise — Task & Time Tracking

Manage tasks, track time with a real-time timer and review where your day went.

**Live demo:** LIVE_URL_PLACEHOLDER

**Test credentials:** `demo@tickwise.app` / `demo1234` (comes with a week of sample data). You can also sign up with your own email.

![Today view](docs/screenshots/today.jpg)

| Tasks with a running timer | Time logs |
| --- | --- |
| ![Tasks](docs/screenshots/tasks.jpg) | ![Time logs](docs/screenshots/time-logs.jpg) |

| Login | Mobile (dark mode) |
| --- | --- |
| ![Login](docs/screenshots/login.jpg) | <img src="docs/screenshots/mobile-dark.jpg" width="260" alt="Mobile" /> |

## Features

**Authentication**
- Sign up, log in, log out. Passwords hashed with bcrypt.
- Session is a signed JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), so it is not readable from JavaScript.
- Every task/time-log endpoint is behind `requireAuth`, and every query is scoped by `user_id`. Another user's task id returns `404`, the same as a missing one, so ids cannot be probed.
- Login is rate limited; unknown email and wrong password return the same error.

**Task management**
- Natural-language entry: type `follow up with designer` and get a suggested title, description and priority that you can edit before saving.
  - Uses Groq (`llama-3.3-70b-versatile`) when `GROQ_API_KEY` is set, with a strict JSON prompt and output sanitizing.
  - Falls back to a local rule-based suggester if the key is missing or the API fails, so creating tasks never breaks.
- View, search and filter tasks; edit title/description/priority/due date; set status Pending / In Progress / Completed; delete.
- Due dates with "Due today" and "Overdue" reminders on tasks and in the daily summary.

**Real-time time tracking**
- Start / Stop on any task; a sticky timer bar shows the running session everywhere in the app (and in the browser tab title).
- The server owns the start time, so the timer survives reloads, other tabs and devices. The client corrects for clock skew using the server time.
- One running timer per user, enforced by a partial unique index. Starting another task stops the current session; completing a task stops its timer.
- Starting a pending task moves it to In Progress.
- Time logs page: all sessions grouped by day, filter by task, add time manually, edit or delete entries, and total time per task.

**Daily summary** (home page)
- Time tracked, sessions, tasks worked on (with time per task), tasks completed that day, and tasks still in progress or pending.
- Uses the browser's time zone, and sessions that cross midnight are split correctly between the two days.
- Browse previous days, plus a 7-day bar chart of tracked hours (click a bar to open that day).

## Tech stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19, React Router, Vite. Plain CSS (responsive, light/dark), SVG chart without a chart library |
| Backend | Node.js, Express 5, Zod validation, bcryptjs, jsonwebtoken, helmet, express-rate-limit |
| Database | PostgreSQL (`pg`). Locally it falls back to [PGlite](https://pglite.dev) (embedded Postgres), so no database install is needed |
| AI | Groq chat completions API (optional) |
| Tests | Vitest + Supertest, 29 API tests running against an in-memory Postgres |
| Deploy | Render (web service + managed Postgres) via `render.yaml`, GitHub Actions CI |

## Project structure

```
.
├── client/                  React app
│   └── src/
│       ├── api/client.js    fetch wrapper + typed API calls
│       ├── context/         AuthContext, TimerContext (single source for the running timer)
│       ├── components/      TimerBar, TaskComposer, TaskItem, modals, WeeklyChart
│       ├── pages/           Today (summary), Tasks, Time logs, Login, Signup
│       └── utils/format.js
├── server/                  Express API
│   ├── src/
│   │   ├── routes/          route definitions (auth, tasks, time-logs, summary)
│   │   ├── controllers/     request handlers
│   │   ├── validators/      zod schemas per resource
│   │   ├── middleware/      auth, validation, error handling
│   │   ├── services/        natural-language task suggester
│   │   └── db/              schema.sql, connection (pg / PGlite), demo seed
│   └── test/                API tests
└── render.yaml              one-click deploy blueprint
```

## Running locally

Requirements: Node.js 20.6+ (22 recommended).

```bash
git clone https://github.com/amartya1523/tickwise-task-time-tracker.git
cd tickwise-task-time-tracker
npm run install:all
cp server/.env.example server/.env   # optional: add GROQ_API_KEY
```

Start the API and the client in two terminals:

```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173 (proxies /api to the server)
```

With `DATABASE_URL` empty the API stores data in `server/.pgdata` using PGlite. To use a real Postgres, set `DATABASE_URL=postgres://user:pass@localhost:5432/tickwise`. The schema is applied automatically on start.

Set `SEED_DEMO=true` to create the demo account with sample data.

Run the tests:

```bash
npm test
```

Production build (the API serves the built client from `client/dist`):

```bash
npm run build && NODE_ENV=production JWT_SECRET=change-me npm start
```

### Environment variables (server)

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | prod | Postgres connection string. Empty = embedded PGlite |
| `JWT_SECRET` | prod | Secret for signing session tokens |
| `PORT` | no | Default `4000` |
| `GROQ_API_KEY` | no | Enables AI task suggestions |
| `GROQ_MODEL` | no | Default `llama-3.3-70b-versatile` |
| `SEED_DEMO` | no | `true` creates the demo account if missing |

## API

All responses are JSON. Errors look like `{ "error": "message", "details": [{ "field", "message" }] }`.
Status codes used: `200`, `201`, `204`, `400` validation, `401` not logged in, `404` not found / not yours, `409` conflict, `429` rate limited.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/signup` | `{ name, email, password }` → creates user, sets cookie |
| POST | `/api/auth/login` | `{ email, password }` |
| POST | `/api/auth/logout` | Clears the session cookie |
| GET | `/api/auth/me` | Current user |
| POST | `/api/tasks/suggest` | `{ input }` → `{ title, description, priority, source }` |
| GET | `/api/tasks?status=&q=` | List own tasks with `totalSeconds` and `isTracking` |
| POST | `/api/tasks` | `{ title, description?, status?, priority?, dueDate?, originalInput? }` |
| GET | `/api/tasks/:id` | One task |
| PATCH | `/api/tasks/:id` | Any of the fields above |
| DELETE | `/api/tasks/:id` | Deletes the task and its time logs |
| GET | `/api/time-logs/active` | Running session (or `null`) and server time |
| POST | `/api/time-logs/start` | `{ taskId }` → starts a session (stops any other) |
| POST | `/api/time-logs/:id/stop` | Stops a session |
| GET | `/api/time-logs?taskId=&from=&to=` | List sessions |
| POST | `/api/time-logs` | Manual entry `{ taskId, startedAt, endedAt, note? }` |
| PATCH | `/api/time-logs/:id` | Edit `startedAt`, `endedAt`, `note` |
| DELETE | `/api/time-logs/:id` | Delete a session |
| GET | `/api/summary/daily?date=YYYY-MM-DD&tz=Area/City` | Daily summary |
| GET | `/api/summary/weekly?end=YYYY-MM-DD&tz=Area/City` | 7 days of tracked seconds and completions |

## Deployment

The repo includes a Render blueprint. In Render: **New → Blueprint**, pick this repo, and it creates the web service and a Postgres database, generates `JWT_SECRET`, and wires `DATABASE_URL`. Optionally add `GROQ_API_KEY` in the service's environment.

## Design notes

- **Why the server owns the timer:** storing only `started_at` on the server (and an open `ended_at`) means the elapsed time is always derived, never accumulated on the client, so it is accurate after reloads, sleeps or switching devices.
- **Data isolation in SQL, not just routes:** every read and write includes `user_id = $currentUser` in the `WHERE` clause, and tests check that a second user gets `404` on every endpoint.
- **Time zones:** day boundaries are computed in Postgres with `AT TIME ZONE` using the browser's IANA zone, and time is clipped to the day, so a session from 23:30 to 01:00 counts 30 minutes on the first day and 60 on the next.
