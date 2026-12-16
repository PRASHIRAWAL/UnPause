# Unpause
**Pick up exactly where you left off.**

A personal planner for interrupted work. The product hypothesis is that saving a concrete next action reduces the time it takes to restart a task. To evaluate it, compare the time from opening the app to starting meaningful work with and without a saved next action. No user study has been conducted yet.

## Plan with your own tasks

The dashboard reads the browser's local date, clock and time zone. Calendar shows a full month and the selected day's deadlines in chronological order. Planning insights compare saved focus time with estimates for completed tasks only. Accounts start empty. Existing records, including samples saved in earlier builds, remain ordinary editable tasks.

## Run locally

Use Node.js 22.14+ and a running MongoDB instance. Run these commands from the repository root.

```sh
npm install
npm run build
npm start
```

Open http://localhost:3000. Express serves the bundled React frontend and the API. Rebuild after changing UI files. Optional local .env values follow.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/unpause
PORT=3000
```

With Docker Desktop running, use `npm run local` to build and start Express and MongoDB on localhost:3000. Compose waits for MongoDB to pass its health check. Use `docker compose stop` to stop both services without deleting the data volume. For HTTPS hosting set NODE_ENV=production to require Secure cookies and supply a private MongoDB connection string via environment settings. Keep credentials out of Git. Add login throttling and operational monitoring before public use.

### Persistent preview without MongoDB

Run `npm run preview` and open http://localhost:4176. The development HTTP adapter uses Node's built-in SQLite module. Node 22 may print an experimental warning. The database in `.local/unpause.sqlite` is private local data excluded from Git and Docker builds. Keep this file to retain accounts, sessions and tasks across restarts. Use the same host and port to keep your session cookie. The old in-memory preview and the MongoDB server each have separate data. No automatic migration occurs. For the internship submission use the MongoDB setup above.

Press Ctrl+K (Command+K on Mac) to open task search. Arrow keys move through results and Enter opens the selected task. The focus dial displays elapsed minutes and seconds. The listening animation shows recognition status only.


## Assignment coverage

| Requirement | Implementation |
| --- | --- |
| Accounts | Registration, sign-in, logout, editable name and email, password change with current password |
| Personal tasks | Create, view, edit, delete with confirmation, complete and reopen |
| Fields | Title, description, priority and local due date/time stored as UTC |
| Overview | Pending, completed, overdue and upcoming counts, status tabs, priority filter and text search |
| Privacy | Every task query includes authenticated owner, never a client-selected account |
| Stack | React TSX, CSS, esbuild, Node.js, Express and MongoDB |
| Submission | Push this repository to GitHub and confirm reviewer access before submitting the link |

## Design and schema

```mermaid
flowchart LR
  UI[React app.tsx] --> Planner[plan.js]
  UI -->|JSON and session cookie| Server[Express server.js]
  Server --> API[api.js]
  API --> Users[(MongoDB users)]
  API --> Tasks[(MongoDB tasks)]
```

- **users** stores UUID _id, name, unique normalized email, salt, scrypt hash, hashed session and expiry. Sign-in replaces the previous session. Logout and password changes invalidate it. Cookies are HttpOnly and SameSite Strict with a seven-day lifetime.
- **tasks** stores UUID _id, owner referencing users._id, title, description, priority, due, done, energy, minutes, spent in seconds, paused, notes, next, link and delays. The compound index covers owner and due. Mutations match both owner and task ID. There are no shared tasks or admin roles.
- **plan.js** excludes completed tasks, exhausted estimates, tasks too long for the window and tasks above the selected energy. High, Medium and Low priority earn 3, 2 and 1 points. Overdue earns 4, otherwise due within 24 hours earns 2. Paused earns 3 and exact energy earns 1. Earlier deadlines break ties. Suggestions are alternatives for one focus session.
- **Focus** offers three first-step prompts when stuck. Pause saves context and a required next action. Save or complete before closing the tab. Timing includes elapsed wall time through saving, including idle time. The completed list compares tracked minutes with estimates. Two or more deadline extensions trigger a review prompt. No automatic rescheduling occurs.

## REST API

Import Unpause.postman_collection.json. Set email and password locally, copy the created task _id to id and set newPassword for password changes. Use the cookie jar. Send application/json for writes, including an empty object for logout and delete. Paths below are relative to /api.

| Method and path | Body or result |
| --- | --- |
| POST /register, POST /login | email and password (8–128 characters), plus name for registration. Returns profile and sets cookie |
| GET /me, PUT /me | Read profile or replace name and email |
| PUT /password, POST /logout | current and password for change, empty object for logout |
| GET /tasks | All tasks of current user |
| POST /tasks, PUT /tasks/:id | title, description, priority (Low/Medium/High), due (ISO), energy (Low/Moderate/High), minutes (1–1440), optional notes, next and link |
| PATCH /tasks/:id | done boolean. For a timed session include seconds, notes, next and link. Pausing requires next |
| DELETE /tasks/:id | Remove owned record |

Errors use an error message field. Typical codes are 400 for invalid data, 401 for missing session or invalid credentials, 404 for an inaccessible task and 409 for duplicate email.

## Tests

Run `npm test` for planner and HTTP lifecycle tests using Node's test runner and the preview adapter. Set TEST_URL to a running Express origin to exercise a disposable MongoDB test database instead. Tests create accounts. For browser coverage start the preview, run `npx playwright install chromium`, then `npm run e2e`. The browser test checks pause, reload, resume and completion.

The local build and preview API tests have passed. MongoDB integration, Docker and the Playwright test still require verification. No hosted demo or browser screenshots are included yet.

## Planning an interrupted day

- Quick add accepts trailing tokens such as `Finish report tomorrow at 6pm !high 45m`. Review the interpreted deadline before adding. Defaults are 15 minutes, Medium priority, Moderate energy and a deadline based on the current local time plus the estimate, rounded up to a minute. An explicit day without a time caps the deadline at 23:59 that day. Today shows unfinished work due on the local calendar day.
- Create or edit a task to add up to 16 subtasks. The optional API field `steps` is an array of objects with title (1–120 characters) and done (boolean). Include the list on full replacement. Focus saves checklist changes on pause or completion.
- Open Rescue my day, choose 5–720 minutes and an energy level. The planner reserves one sixth of the window rounded up, then takes ranked tasks that fit the remaining time. Skip a suggestion to refill the window. Starting a plan opens the first task. The queue is temporary and clears on refresh or sign-out. No deadlines change.
- Workspace.tsx contains the dashboard controls. planning.js handles quick entry and recovery selection. PREVIEW_DIR selects the bundle folder and PREVIEW_PORT overrides the port. Preview instances in one repository share the same SQLite file.

## Recurring tasks, calendar entry and undo

- Select a date in Calendar and use Add a task for that day. Review the local deadline before saving.
- The task editor accepts Never, Daily or Weekly in the repeat field. Completing a recurring task sends nextDue as an ISO timestamp calculated from the device calendar. It schedules one future occurrence, skipping missed dates. The next entry keeps the description and resource link and resets the checklist, timer and pause context. Change Repeat to Never on the pending occurrence to end the series.
- Delete hides a task immediately. Undo sends PATCH /api/tasks/:id with {"restore":true} within 30 seconds. Only the owner can restore it. The button disappears on refresh or sign-out. MongoDB uses a TTL index for subsequent cleanup.

## Workspace pages

The client uses hash navigation, so each page can be bookmarked without special server routes. Today (#/today) combines a daily progress ring, recommendations and overdue tasks. Tasks (#/tasks) includes the full list, text search and status filters. Calendar (#/calendar) shows a month, date picker and selected day agenda. Insights (#/insights) groups work by due date and compares tracked focus time with estimates.

Pages.tsx contains the navigation and page components. The desktop sidebar becomes a bottom navigation bar on smaller screens. The interface respects the system reduced motion setting. Refresh an existing preview tab to load the new bundle.

## Voice and bulk entry

Choose **Voice add** next to New task. Start speaking, separate tasks with “next task”, then stop and choose Review tasks. Alternatively paste one task per line. Review the inferred fields, correct any mistakes and save the list. Removing a draft does not delete an existing task. Each confirmed task uses the ordinary authenticated creation endpoint. If a later request fails, successfully saved tasks are removed from the review.

Example — “Finish report tomorrow at six PM, high priority, forty five minutes. Next task, call Mom Friday at noon.”

The browser handles English speech recognition. Support varies and the browser may send audio to its recognition service. Use localhost or HTTPS and allow microphone access when prompted. Unpause never uploads audio to its own API. The transcript is parsed locally using rules in dictation.js. Recognized patterns include relative days, weekdays, named months, 12-hour times with AM/PM, 24-hour times with minutes, durations, priority, energy and daily or weekly repetition. Unclear phrasing may need correction. Drafts are discarded on close.
