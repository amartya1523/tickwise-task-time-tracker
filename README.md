<div align="center">

<img src="client/public/favicon.svg" width="72" alt="Tickwise logo" />

# Tickwise

**Plan your tasks, track your time, and see where your day went.**

A full-stack task and time tracking app with natural-language task entry, a real-time timer, and daily productivity summaries.

[![CI](https://github.com/amartya1523/tickwise-task-time-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/amartya1523/tickwise-task-time-tracker/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/node-%E2%89%A520.6-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Tests](https://img.shields.io/badge/API%20tests-29%20passing-2ea44f)
![License](https://img.shields.io/badge/license-MIT-blue)

**[Live demo](https://tickwise.onrender.com)** · [Features](#features) · [Run locally](#run-locally) · [API](#api-reference) · [Architecture](#architecture)

</div>

---

## Try it

| | |
| --- | --- |
| **Live app** | https://tickwise.onrender.com |
| **Test account** | `demo@tickwise.app` / `demo1234` |
| **What's in it** | 7 tasks and a week of tracked sessions, so the summary and chart are already filled in |

You can also create your own account. Each account only sees its own data.

> The app runs on Render's free tier, so the first request after a period of inactivity can take about 30 to 50 seconds while the server wakes up.

![Today view](docs/screenshots/today.jpg)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/tasks.jpg" alt="Tasks with a running timer" /><p align="center"><sub>Tasks, with a timer running</sub></p></td>
    <td width="50%"><img src="docs/screenshots/time-logs.jpg" alt="Time logs" /><p align="center"><sub>Time logs and total time per task</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/login.jpg" alt="Login" /><p align="center"><sub>Login</sub></p></td>
    <td width="50%" align="center"><img src="docs/screenshots/mobile-dark.jpg" width="230" alt="Mobile, dark mode" /><p align="center"><sub>Mobile, dark mode</sub></p></td>
  </tr>
</table>

---

## Contents

- [Requirements coverage](#requirements-coverage)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Run locally](#run-locally)
- [Testing](#testing)
- [API reference](#api-reference)
- [Security](#security)
- [Deployment](#deployment)
- [Design decisions](#design-decisions)
- [What I would add next](#what-i-would-add-next)

---

## Requirements coverage

| Requirement | Status | Where |
| --- | :---: | --- |
| Sign up, log in, log out securely | ✅ | `server/src/controllers/authController.js` |
| Users see and manage only their own data | ✅ | Every query is scoped by `user_id` and covered by isolation tests |
| Protected routes and APIs | ✅ | `requireAuth` middleware on the API, `RequireAuth` route guard on the client |
| Create tasks from natural language | ✅ | `POST /api/tasks/suggest` and `server/src/services/taskSuggester.js` |
| AI-generated title and description (optional) | ✅ | Groq LLM, with a rule-based fallback |
| View, edit and delete tasks | ✅ | Tasks page and `/api/tasks` |
| Status: Pending, In Progress, Completed | ✅ | Inline status selector and edit modal |
| Start and Stop buttons | ✅ | On every task and in the sticky timer bar |
| Each session stored as a time log | ✅ | `time_logs` table |
| Elapsed time shown while tracking | ✅ | Live `HH:MM:SS` in the timer bar, the task card and the browser tab title |
| View all time logs | ✅ | Time logs page, grouped by day and filterable by task |
| Total time per task | ✅ | On each task card and in the "Total per task" panel |
| Daily summary: tasks worked on, total time, completed, in progress and pending | ✅ | Today page and `GET /api/summary/daily` |
| REST API with CRUD for tasks and time logs | ✅ | [API reference](#api-reference) |
| Validation, error handling, meaningful status codes | ✅ | Zod schemas and a central error handler (400, 401, 404, 409, 429) |
| Organised routes and controllers | ✅ | `routes/`, `controllers/`, `validators/`, `middleware/`, `services/` |
| Deployed, with README, live link and test credentials | ✅ | Render, see [Deployment](#deployment) |
| **Bonus:** productivity charts | ✅ | 7-day bar chart on the Today page |
| **Bonus:** weekly summary | ✅ | `GET /api/summary/weekly`, with totals for hours and completed tasks |
| **Bonus:** reminders | ✅ | "Due today" and "Overdue" badges on tasks and in the summary |

---

## Features

### Authentication
- Email and password sign-up and login. Passwords are hashed with bcrypt.
- The session is a signed JWT stored in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production), so page scripts cannot read it.
- Sessions are restored on reload. If the session expires, the user is sent back to the login page.

### Natural-language tasks
Type the task the way you would say it:

```
follow up with designer
```

Tickwise suggests a structured version that you can edit before saving:

```
Title:        Follow up with UI Designer
Description:  Send a Slack message to confirm wireframe delivery status.
Priority:     medium
```

- When `GROQ_API_KEY` is set, suggestions come from an LLM (`llama-3.3-70b-versatile`). The model must return strict JSON, and its output is checked: title and description lengths are limited, and only the allowed priority values are accepted.
- If the key is missing, the API is slow (8-second timeout) or the response is invalid, a built-in rule-based suggester takes over. It formats the title, picks a description that matches the verb ("review…", "fix…", "call…") and detects urgency ("asap", "today"). Creating a task never depends on a third-party API.
- The original note is saved with the task, so you can see what it was created from.

### Real-time time tracking
- **Start** and **Stop** buttons on every open task. A sticky timer bar shows the running task and its elapsed time on every page.
- The timer **survives reloads, other tabs and other devices**, because the server stores the start time and the client only calculates the difference. The client also corrects for differences between the device clock and the server clock.
- **Only one timer runs per user**, enforced in the database. Starting another task stops the current one (switching tasks). Completing a task stops its timer, and starting a pending task moves it to In Progress.
- Time logs page: sessions grouped by day, filter by task, **add time manually** for work you didn't track, edit or delete entries, and see the total time per task.

### Daily summary
- Total time tracked, number of sessions, time per task, tasks completed that day, and tasks still in progress or pending (high priority first).
- Uses the browser's **time zone**. A session that crosses midnight is split correctly between the two days.
- Go back to earlier days with the date picker, or click any bar in the 7-day chart.

### UI and UX
- Responsive from 360px phones to wide desktops. Light and dark mode follow the system setting.
- Inline validation messages, empty states, loading states and confirmations before deleting.
- Accessible markup: labelled controls, native `<dialog>` modals with Esc to close, keyboard-operable chart bars, and visible focus rings.

---

## Tech stack

| Layer | Technology | Why |
| --- | --- | --- |
| Frontend | React 19, React Router 7, Vite | Fast dev server and a small build. Context is enough state management for an app this size |
| Styling | Hand-written CSS with custom properties | Light and dark themes with no UI library to download |
| Charts | Plain SVG component | One chart did not justify a charting library |
| Backend | Node.js, Express 5 | Express 5 forwards errors from async handlers to the error middleware automatically |
| Validation | Zod | One schema per request gives typed input and field-level error messages |
| Database | PostgreSQL (`pg`) | Partial unique indexes, time zone arithmetic and `generate_series` do the real work |
| Local DB | [PGlite](https://pglite.dev) | Real Postgres compiled to WASM: local setup and tests need no database install |
| Auth | bcryptjs, jsonwebtoken, cookie-parser | Stateless sessions in an httpOnly cookie |
| Hardening | helmet, express-rate-limit | Security headers and protection against brute-force logins |
| AI | Groq Chat Completions API (optional) | Fast, OpenAI-compatible, with JSON mode |
| Testing | Vitest, Supertest | API tests against an in-memory Postgres |
| CI/CD | GitHub Actions, Render Blueprint | Tests and build on every push. One-file infrastructure |

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>Auth + Timer contexts]
  end
  subgraph Server["Node.js / Express"]
    MW[helmet · json · cookies<br/>rate limit · requireAuth · zod]
    R[routes] --> C[controllers]
    C --> S[taskSuggester service]
  end
  DB[(PostgreSQL)]
  AI[Groq LLM API]

  UI -- "fetch /api/* (httpOnly cookie)" --> MW --> R
  C -- "parameterised SQL" --> DB
  S -- "optional" --> AI
  Server -- "serves built SPA" --> UI
```

In production one Node service serves both the API (`/api/*`) and the built React app. The frontend and API share an origin, so cookies work without any CORS setup.

### Data model

```mermaid
erDiagram
  USERS ||--o{ TASKS : owns
  USERS ||--o{ TIME_LOGS : owns
  TASKS ||--o{ TIME_LOGS : "tracked by"

  USERS {
    uuid id PK
    text name
    text email "unique, case-insensitive"
    text password_hash
  }
  TASKS {
    uuid id PK
    uuid user_id FK
    text title
    text description
    text status "pending | in_progress | completed"
    text priority "low | medium | high"
    date due_date
    text original_input "the natural-language note"
    timestamptz completed_at
  }
  TIME_LOGS {
    uuid id PK
    uuid user_id FK
    uuid task_id FK
    timestamptz started_at
    timestamptz ended_at "NULL while running"
    text note
  }
```

Key constraints (see [`schema.sql`](server/src/db/schema.sql)):
- `UNIQUE (user_id) WHERE ended_at IS NULL`: at most one running timer per user, guaranteed by the database even with concurrent requests.
- `CHECK (ended_at IS NULL OR ended_at >= started_at)`: no negative sessions.
- `ON DELETE CASCADE`: deleting a task also deletes its time logs.
- `CHECK` constraints on `status` and `priority`.

### Project structure

```
.
├── client/                      React app (Vite)
│   └── src/
│       ├── api/client.js        fetch wrapper, error type, one function per endpoint
│       ├── context/
│       │   ├── AuthContext.jsx  session restore, login/signup/logout
│       │   └── TimerContext.jsx the single source of truth for the running timer
│       ├── components/          TimerBar, TaskComposer, TaskItem, WeeklyChart, modals
│       ├── pages/               Today (summary), Tasks, Time logs, Login, Signup
│       ├── hooks/useAsync.js    data loading that ignores stale responses
│       └── utils/format.js      durations, dates, due-date labels
├── server/                      Express API
│   ├── src/
│   │   ├── app.js               app factory (used by the server and the tests)
│   │   ├── index.js             entry point
│   │   ├── config.js            environment config
│   │   ├── routes/              auth, tasks, time-logs, summary
│   │   ├── controllers/         request handlers, one file per resource
│   │   ├── validators/          zod schemas, one file per resource
│   │   ├── middleware/          requireAuth, validate, errorHandler
│   │   ├── services/            natural-language task suggester
│   │   └── db/                  schema.sql, pg/PGlite connection, demo seed
│   └── test/                    29 API tests
├── docs/screenshots/
├── render.yaml                  Render Blueprint (web service + Postgres)
└── .github/workflows/ci.yml     tests + client build
```

---

## Run locally

**Requirements:** Node.js 20.6 or later (22 recommended). **No database install is needed.**

```bash
git clone https://github.com/amartya1523/tickwise-task-time-tracker.git
cd tickwise-task-time-tracker
npm run install:all
cp server/.env.example server/.env      # optional: add GROQ_API_KEY, SEED_DEMO=true
```

Start the API and the client in two terminals:

```bash
npm run dev:server      # API on http://localhost:4000
```

```bash
npm run dev:client      # app on http://localhost:5173 (proxies /api to :4000)
```

Open http://localhost:5173 and sign up. Set `SEED_DEMO=true` in `server/.env` to also get the demo account with sample data.

> With `DATABASE_URL` empty, data is stored in `server/.pgdata` using PGlite, a real Postgres engine embedded in Node. To use your own Postgres instead, set `DATABASE_URL=postgres://user:pass@localhost:5432/tickwise`. The schema is created automatically on startup.

**Production build.** The API serves the compiled client:

```bash
npm run build
NODE_ENV=production JWT_SECRET=some-long-secret npm start     # http://localhost:4000
```

### Environment variables

| Variable | Required | Default | Description |
| --- | :---: | --- | --- |
| `DATABASE_URL` | in production | *(empty, uses PGlite)* | Postgres connection string |
| `JWT_SECRET` | in production | dev-only value | Secret for signing session tokens. The server refuses to start in production without it |
| `PORT` | | `4000` | HTTP port |
| `GROQ_API_KEY` | | | Turns on LLM task suggestions |
| `GROQ_MODEL` | | `llama-3.3-70b-versatile` | Model used for suggestions |
| `SEED_DEMO` | | | `true` creates the demo account if it doesn't exist |

---

## Testing

```bash
npm test
```

29 API tests run against a fresh in-memory Postgres (PGlite), so they need no setup and take about 5 seconds. CI runs them, then builds the client, on every push.

| Suite | What it checks |
| --- | --- |
| `auth.test.js` | signup and duplicate emails (case-insensitive), field validation, login, the same error for unknown email and wrong password, `/me`, logout, tampered tokens, malformed JSON |
| `tasks.test.js` | full CRUD, `completed_at` updates, **cross-user isolation on every endpoint**, filtering and search (including literal `%`), validation of ids, dates and statuses, natural-language suggestions |
| `timeLogs.test.js` | start and stop, stopping twice returns 409, one running timer and task switching, no tracking on completed tasks, completing a task stops its timer, manual entries and range validation, per-task totals, cross-user isolation |
| `summary.test.js` | **a session crossing midnight split between days in `Asia/Kolkata` vs `UTC`**, completed, in-progress and pending lists, time zone and date validation, the 7-day weekly summary |
| `suggester.test.js` | using and checking LLM output, and falling back to rules on API errors or invalid JSON |
| `seedDemo.test.js` | the demo account is created once and can log in with data present |

---

## API reference

Base URL: `/api`. All request and response bodies are JSON. Authenticated routes need the session cookie set by login or signup.

**Error format**

```json
{
  "error": "Validation failed",
  "details": [{ "field": "endedAt", "message": "End time must be after start time" }]
}
```

| Status | Meaning |
| --- | --- |
| `200` / `201` / `204` | OK / created / deleted |
| `400` | Validation failed, bad JSON or an invalid id |
| `401` | Not logged in or session expired |
| `404` | Not found, **or owned by another user** (the response is the same, so ids can't be probed) |
| `409` | Conflict: email already registered, timer already stopped, or tracking a completed task |
| `429` | Too many login or signup attempts |

### Auth

| Method | Endpoint | Body | Response |
| --- | --- | --- | --- |
| `POST` | `/auth/signup` | `{ name, email, password }` | `201 { user }` and sets the cookie |
| `POST` | `/auth/login` | `{ email, password }` | `200 { user }` and sets the cookie |
| `POST` | `/auth/logout` | | `204` and clears the cookie |
| `GET` | `/auth/me` | | `200 { user }` |

### Tasks

| Method | Endpoint | Body / query | Response |
| --- | --- | --- | --- |
| `POST` | `/tasks/suggest` | `{ input }` | `{ suggestion: { title, description, priority, source: "ai" or "rules" } }` |
| `GET` | `/tasks` | `?status=pending\|in_progress\|completed&q=text` | `{ tasks: Task[] }` |
| `POST` | `/tasks` | `{ title, description?, status?, priority?, dueDate?, originalInput? }` | `201 { task }` |
| `GET` | `/tasks/:id` | | `{ task }` |
| `PATCH` | `/tasks/:id` | any of `title, description, status, priority, dueDate` | `{ task }` |
| `DELETE` | `/tasks/:id` | | `204` (its time logs are deleted too) |

Each task includes `totalSeconds` (all sessions, counting a running one up to now), `finishedSeconds` and `isTracking`.

### Time logs

| Method | Endpoint | Body / query | Response |
| --- | --- | --- | --- |
| `GET` | `/time-logs/active` | | `{ log or null, serverTime }` |
| `POST` | `/time-logs/start` | `{ taskId, note? }` | `201 { log, stoppedLogId }` (stops any other running session) |
| `POST` | `/time-logs/:id/stop` | | `{ log }` |
| `GET` | `/time-logs` | `?taskId=&from=&to=&limit=` | `{ logs: TimeLog[] }` |
| `POST` | `/time-logs` | `{ taskId, startedAt, endedAt, note? }` | `201 { log }` (manual entry) |
| `PATCH` | `/time-logs/:id` | any of `startedAt, endedAt, note` | `{ log }` |
| `DELETE` | `/time-logs/:id` | | `204` |

Manual entries must end after they start, cannot end in the future, and cannot be longer than 24 hours.

### Summary

| Method | Endpoint | Query | Response |
| --- | --- | --- | --- |
| `GET` | `/summary/daily` | `?date=YYYY-MM-DD&tz=Asia/Kolkata` | `{ totalSeconds, sessionCount, tasksWorkedOn, completedTasks, inProgressTasks, pendingTasks }` |
| `GET` | `/summary/weekly` | `?end=YYYY-MM-DD&tz=Asia/Kolkata` | `{ days: [{ date, seconds, completed }] (7 days), totalSeconds, completedCount }` |

<details>
<summary><b>Example: create a task from a note and track it with curl</b></summary>

```bash
API=http://localhost:4000/api

# sign up (stores the session cookie in ./jar)
curl -c jar -H 'Content-Type: application/json' \
  -d '{"name":"Asha","email":"asha@example.com","password":"secret123"}' $API/auth/signup

# turn a rough note into a structured task
curl -b jar -H 'Content-Type: application/json' \
  -d '{"input":"follow up with designer"}' $API/tasks/suggest

# save it
curl -b jar -H 'Content-Type: application/json' \
  -d '{"title":"Follow up with UI Designer","description":"Confirm wireframe delivery status."}' $API/tasks

# start and stop the timer
curl -b jar -H 'Content-Type: application/json' -d '{"taskId":"<task id>"}' $API/time-logs/start
curl -b jar -X POST $API/time-logs/<log id>/stop

# today's summary in your time zone
curl -b jar "$API/summary/daily?tz=Asia/Kolkata"
```

</details>

---

## Security

- **Passwords:** bcrypt with a cost of 10. Signup requires at least 8 characters with a letter and a number. Hashes are never returned by the API.
- **Sessions:** a JWT valid for 7 days, in an `httpOnly` + `SameSite=Lax` (+ `Secure` in production) cookie. Page scripts cannot read it, which limits the damage of any XSS.
- **Authorisation:** checked in SQL, not only in the router. Every read and write includes `WHERE user_id = $currentUser`, and another user's ids return `404`.
- **Login enumeration:** unknown emails are compared against a dummy hash, so the error message and response time are the same as for a wrong password.
- **Brute force:** login and signup are rate limited to 30 requests per 15 minutes per IP.
- **Injection:** all SQL is parameterised. `LIKE` wildcards in search are escaped.
- **Input:** every body, query and path parameter goes through a Zod schema. Request bodies are limited to 100 KB. Security headers come from `helmet`.
- **CSRF:** the cookie is `SameSite=Lax` and the API only accepts JSON bodies, so cross-site form posts cannot reach the state-changing routes.

---

## Deployment

Deployed on **Render** using the [`render.yaml`](render.yaml) Blueprint:

1. Render dashboard → **New → Blueprint** → choose this repository.
2. Render creates a **Node web service** and a **managed PostgreSQL** database, wires `DATABASE_URL`, generates `JWT_SECRET` and sets `SEED_DEMO=true`.
3. Optional: add `GROQ_API_KEY` under the web service's **Environment** settings to turn on LLM suggestions.

Build: `npm run build` (installs both packages and builds the client) · Start: `npm start` · Health check: `GET /api/health`.

---

## Design decisions

**The server owns the timer.** A running session is a row with `started_at` set and `ended_at = NULL`. The client never adds up time itself; it shows `now − started_at`, corrected by the server's clock. Reloading, closing the laptop or opening the app on another device all show the right number, and nothing is lost if the browser crashes.

**"One running timer" is a database rule, not an `if` statement.** A partial unique index means two quick clicks or two open tabs cannot create two running sessions. The API turns the race into a clean `409`.

**Time zones are handled in SQL.** The browser sends its IANA time zone, and Postgres works out the day boundaries with `AT TIME ZONE`. Each session is clipped to the day with `GREATEST`/`LEAST`, so a 23:30 to 01:00 session counts 30 minutes on day one and 60 on day two. This is tested.

**AI is helpful but never required.** The LLM suggests and the user decides: suggestions are always editable before saving, and the rule-based fallback keeps task creation working without a key or when the API is down. LLM output is treated as untrusted and checked before use.

**The same SQL in development, tests and production.** PGlite runs real Postgres in-process, so local runs and the test suite use the same SQL dialect and constraints as production, without Docker or mocks.

**Small dependency footprint.** No UI kit, state library or chart library. The built client is about 91 KB gzipped.

---

## What I would add next

- Refresh-token rotation and a "log out everywhere" option
- Browser notifications for due tasks, and an idle-timer warning ("still working?")
- Tags or projects on tasks, with filtering, plus CSV export of time logs
- Drag-and-drop ordering and keyboard shortcuts (for example, `S` to start or stop)
- End-to-end tests with Playwright for the main user flows

---

<div align="center">
<sub>Built by <b>Amartya Vikram Singh</b> · MIT License</sub>
</div>
