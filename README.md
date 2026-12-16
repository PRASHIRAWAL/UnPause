<div align="center">

# UnPause
### Pick up exactly where you left off.

A privacy-first personal productivity workspace that helps you plan, focus, pause and resume work without losing context.
![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?logo=node.js&logoColor=white) ![Express](https://img.shields.io/badge/Express-API-222222?logo=express) ![MongoDB](https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-Setup-2496ED?logo=docker&logoColor=white)
[Features](#features) · [Getting started](#getting-started) · [Architecture](#architecture) · [Security](#authentication-and-task-privacy) · [Testing](#testing)

</div>
## Overview

Traditional to-do lists help users remember what to do, but often leave them to reconstruct where they stopped. UnPause addresses this problem by preserving the context of interrupted work and helping users select realistic tasks based on their available time and energy.
Built as a full-stack personal task management application for the **GetFly Technologies Full Stack Developer Internship — December 2026**, UnPause combines private multi-user task management with a context-aware productivity workflow.
## Features

### Core task management

- Individual accounts with registration, login, logout, profile editing and password changes.
- Create, read, update, delete, complete and reopen tasks.
- Task titles, descriptions, priorities and due dates with time.
- Pending, completed, overdue and upcoming task views, with search and filtering.
- Responsive workspace with Today, Tasks, Calendar and Insights pages.
### What makes UnPause different?
| Feature | Purpose |
| --- | --- |
| Pause & Resume | Preserve progress, notes, a concrete next action and a resource link when interrupted. |
| Focus Mode | Track time spent, work through subtasks and use first-step prompts to overcome hesitation. |
| Smart Planning | Rank suitable tasks using time, energy, urgency, priority and saved pause context. |
| Rescue My Day | Build a realistic recovery plan for the time and energy remaining, without changing deadlines. |
| Quick Add | Convert shorthand task descriptions into structured task details. |
| Voice & Bulk Entry | Turn spoken or pasted task lists into editable drafts before saving. |
| Recurring Tasks | Schedule daily or weekly follow-up occurrences. |
| Undo Delete | Restore an accidentally deleted task within 30 seconds. |
| Productivity Insights | Compare actual focus time with estimated effort and identify repeated deadline extensions. |
The planning and text-parsing features use deterministic rules rather than an external LLM. Speech recognition depends on browser support.
## Application walkthrough
1. Register a new account and create a task using Quick Add, for example `Finish report tomorrow at 6pm !high 45m`.
2. Start a focus session and work through the task checklist.
3. Select **Pause & save** and record the next action, such as “Review the final two sections”.
4. Reload the application and resume the task using the saved context.
5. Complete the task and review the progress in Insights.
6. Register a second account in a private browser window to demonstrate that its task list is independent.
## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript (TSX), CSS |
| Backend | Node.js, Express.js, REST API |
| Database | MongoDB |
| Build | esbuild |
| Authentication | Cookie-based sessions, scrypt password hashing |
| Testing | Automated logic and integration tests, Playwright |
| Tooling | Docker Compose, GitHub Actions, Postman |
| Local preview (optional) | Node.js SQLite adapter |
## Getting started

The frontend and backend share a root `package.json`. Express serves the compiled React application and REST API together, so separate frontend and backend terminals are not required.
### Option 1 — Docker (recommended for reviewers)

Prerequisite: Docker Desktop or Docker Engine with Compose.

```bash
git clone https://github.com/PRASHIRAWAL/UnPause.git
cd UnPause
docker compose up --build -d --wait
```

Open **http://localhost:3000**. Compose starts the application and MongoDB, including the database health check. No MongoDB Atlas account is needed.

To stop the application while preserving data:

```bash
docker compose stop
```
### Option 2 — Local Node.js and MongoDB

Prerequisites: Node.js 22.14 or newer, npm, Git and a running MongoDB instance.

```bash
git clone https://github.com/PRASHIRAWAL/UnPause.git
cd UnPause
npm ci
```

Create a root `.env` file using `.env.example` as a reference, if custom configuration is needed:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/unpause
PORT=3000
```

```bash
npm run build
npm start
```
Open **http://localhost:3000**. The build compiles the frontend into `dist/`; the start command launches the Express backend. Rebuild after changing frontend files.
### Environment configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string; use a private connection string for hosted databases. |
| `PORT` | Application HTTP port (3000 for the standard setup). |
| `NODE_ENV` | Set to `production` for HTTPS deployments requiring Secure cookies. |

Compose supplies its own MongoDB URI and publishes port 3000 on loopback. For HTTPS deployments, pass `NODE_ENV=production` into the server environment.

Never commit real credentials or private connection strings. Use HTTPS for hosted deployments.
### Optional local preview

```bash
npm ci
npm run preview
```

Open http://localhost:4176. This mode uses a separate persistent SQLite database at `.local/unpause.sqlite`. It is intended for local development and does not automatically synchronize with MongoDB. **Use the MongoDB configuration for internship evaluation.**
## Architecture

```mermaid
flowchart LR
    A[React workspace] --> B[Planning and parsing logic]
    A -->|REST API and session cookie| C[Express server]
    C --> D[Authenticated API]
    D --> E[(MongoDB users)]
    D --> F[(MongoDB tasks)]
```
### Repository structure
```text
UnPause/
├── frontend/
│   └── src/
│       ├── components/     # Workspace UI and interaction components
│       ├── lib/            # Planning, dates and input parsing
│       └── styles/         # Responsive layout and themes
├── backend/
│   ├── src/                # Express API, authentication and database logic
│   └── preview/            # Local SQLite preview utilities
├── docs/                   # API documentation and Postman collection
├── tests/                  # Logic, privacy and integration checks
├── .github/workflows/      # Automated verification
├── .env.example
├── Dockerfile
├── compose.yaml
├── package.json
└── README.md
```
### Data model

| Collection | Responsibility |
| --- | --- |
| `users` | Account identity, normalized email, salted password hash and session metadata. |
| `tasks` | Owner ID, task details, completion state, deadline, planning estimates and saved focus context. |

Tasks reference their creator through an owner field. An owner/deadline compound index supports user-specific task retrieval.
## Authentication and task privacy

Privacy is enforced by the backend, not merely by hiding tasks in the frontend.
- Passwords are salted and hashed using scrypt.
- Sessions use HttpOnly, SameSite Strict cookies with a seven-day lifetime; session tokens are stored as hashes.
- The server derives ownership from the session and ignores client-supplied owner IDs.
- Task retrieval is scoped to the authenticated owner. Task mutations match both the task ID and owner ID.
- Each account has one active session. Signing in again replaces it. Logout and password changes revoke it.
- No administrative access, shared tasks or task assignment between users is provided.
- Express serves the UI and API on the same origin. Writes require JSON. The server grants no cross-origin permissions.
The intended authorization flow is:

```mermaid
flowchart TD
    A[Task request] --> B{Valid session?}
    B -->|No| C[Reject request]
    B -->|Yes| D[Resolve authenticated user]
    D --> E[Scope database operation to owner]
    E --> F[Return only authorized result]
```
## REST API

The repository includes endpoint documentation and a Postman collection in [`docs/`](docs/). These cover account operations and authenticated task management. Use the supplied collection to explore requests and verify ownership restrictions.
## Testing

Run `npm ci` before testing. The build bundles TSX with esbuild. There is no separate type check or lint command.

Install dependencies and run:

```bash
npm test
```

The default tests use temporary SQLite databases and cover planning logic, dictation parsing, persistence and privacy. The repository also provides MongoDB integration verification and browser checks.

For the MongoDB and browser verification workflow, run the following in PowerShell with Docker running and port 3000 available:
```powershell
$env:COMPOSE_PROJECT_NAME = "unpause_test"
$env:TEST_URL = "http://127.0.0.1:3000"
npm run local
npm run verify:mongo
npx playwright install chromium
npm run e2e
docker compose stop
```

Use a dedicated test database because integration tests create accounts. The GitHub Actions workflow includes build, persistence, cross-account privacy and browser checks. Browser speech tests simulate recognition; actual microphone behavior should be checked manually.

The two-account tests cover forged owner and task IDs, private lists and individual reads, edits, completion, reopening, deletion and undo. Deleted tasks disappear immediately. Undo is available for 30 seconds before the record becomes eligible for automatic removal.
## Internship requirement coverage
| GetFly requirement | UnPause implementation |
| --- | --- |
| User accounts | Registration, login and logout |
| Personal task management | CRUD, complete and reopen |
| Task details | Title, description, priority, due date/time |
| Task overview | Pending, completed, overdue, upcoming, search and filters |
| Profile | Edit name/email and change password |
| Backend privacy | Authenticated owner-scoped task operations |
| Required stack | React, Node.js, Express and MongoDB |
| Documentation | Setup, configuration, architecture and API documentation |
## Screenshots


### Today dashboard
![Today dashboard](docs/screenshots/today.png)
### Focus and pause workflow
![Focus mode](docs/screenshots/focus.png)
### Task management
![Tasks](docs/screenshots/tasks.png)
### Calendar and insights
![Calendar](docs/screenshots/calendar.png)
![Insights](docs/screenshots/insights.png)

Browser verification captures screenshots in the `unpause-browser-checks` workflow artifact when available.
## Current limitations

- Browser speech recognition availability and accuracy vary; audio may be processed by the browser's recognition service.
- Recovery plans are temporary and do not automatically reschedule deadlines.
- Public production deployment should add login rate limiting and operational monitoring.
## Author

**Prashi Rawal** · [GitHub](https://github.com/PRASHIRAWAL)

Developed for the GetFly Technologies Full Stack Developer Internship assignment, December 2026.

---

<div align="center"><strong>Less time remembering. More time moving forward.</strong></div>
