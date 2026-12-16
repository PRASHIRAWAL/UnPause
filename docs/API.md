# Unpause REST API

Import the [Postman collection](Unpause.postman_collection.json). Set email and password locally, copy the created task _id to id and set newPassword for password changes. Use the cookie jar. Send application/json for writes, including an empty object for logout and delete. Paths below are relative to /api.

| Method and path | Body or result |
| --- | --- |
| POST /register, POST /login | email and password (8–128 characters), plus name for registration. Returns profile and sets cookie |
| GET /me, PUT /me | Read profile or replace name and email |
| PUT /password, POST /logout | current and password for change, empty object for logout |
| GET /tasks/:id | One active task belonging to the signed-in user. The API returns 404 for missing or deleted tasks and tasks owned by another user. |
| GET /tasks | All tasks of current user |
| POST /tasks, PUT /tasks/:id | title, description, priority (Low/Medium/High), due (ISO), energy (Low/Moderate/High), minutes (1–1440), optional notes, next and link |
| PATCH /tasks/:id | done boolean. For a timed session include seconds, notes, next and link. Pausing requires next |
| DELETE /tasks/:id | Remove owned record |

Errors use an error message field. Typical codes are 400 for invalid data, 401 for missing session or invalid credentials, 404 for an inaccessible task and 409 for duplicate email.

## Additional task fields

- Send up to 16 checklist entries in `steps`. Each entry has a title and a boolean done field.
- Set `repeat` to Never, Daily or Weekly. To complete a repeating task, include the next ISO deadline in `nextDue`.
- To undo a deletion within 30 seconds, send `{"restore":true}` to the same task with PATCH.
- The server assigns the owner from the session and ignores any client-supplied owner. Cross-account task changes return 404.

[Back to setup](../README.md)
