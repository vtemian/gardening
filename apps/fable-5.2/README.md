# Uptime Monitor

Checks HTTP endpoints on a schedule, opens an incident when one goes down, and
shows the result on a public status page.

- **Backend**: FastAPI, SQLModel, PostgreSQL
- **Background work**: Celery worker + Celery beat, Redis as the broker
- **Frontend**: React + TypeScript (Vite)

## Run the app

Requires Docker with Docker Compose.

```sh
docker compose up
```

| What               | URL                              |
| ------------------ | -------------------------------- |
| Public status page | http://localhost:5173/           |
| Admin page         | http://localhost:5173/admin      |
| API docs           | http://localhost:8000/docs       |

The source directories are mounted into the containers, and everything reloads
when code changes: the API (uvicorn `--reload`), the Celery worker and beat
(restarted by `watchfiles`) and the frontend (Vite hot reload).

After changing `backend/requirements*.txt` or `frontend/package.json`, rebuild
with `docker compose up --build` (for the frontend, also add
`--renew-anon-volumes` or remove the `frontend_node_modules` volume).

To start over with an empty database: `docker compose down -v`.

> **There is no login.** Anyone who can reach the app can use the admin page
> and make the worker send GET requests to any URL it can reach. Compose
> therefore publishes the ports on `127.0.0.1` only. Do not expose it further
> before adding authentication.

## Run the tests

Backend (pytest, uses an in-memory SQLite database, needs no running services):

```sh
docker compose run --rm --no-deps backend pytest
```

Frontend (Vitest + Testing Library, and the TypeScript check):

```sh
docker compose run --rm --no-deps frontend npm test
docker compose run --rm --no-deps frontend npm run typecheck
```

Without Docker: `pip install -r requirements-dev.txt && pytest` in `backend/`
(Python 3.11+), and `npm ci && npm test` in `frontend/` (Node 22).

The backend tests can also run against PostgreSQL by setting
`TEST_DATABASE_URL`. They drop every table in that database, so give them a
database of their own, never the development one.

## How it works

```
beat ──every 10 s──▶ dispatch_due_checks ──one task per due monitor──▶ check_monitor
                     (worker)                                          (worker)
```

- Each monitor has a `next_check_at`. Every 10 seconds the scheduler task
  claims the active monitors that are due, moves their `next_check_at` forward
  by their interval, and queues one `check_monitor` task for each. A check
  therefore starts at most about 10 seconds late.
- `check_monitor` sends an HTTP GET with a 10 second limit on the whole
  request and stores the status code, the response time and pass/fail.
  Redirects are not followed, so a 3xx answer counts as a pass, as does a 2xx.
  Anything else fails, including timeouts and connection errors (stored
  without a status code, with the error text). The response time is the time
  until the response headers arrive; the body is not downloaded.
- After 2 failed checks in a row the monitor is **down** and an incident opens,
  starting at the time of the second failed check. The next passing check
  closes it.
- Uptime is the share of passing checks among the checks of the last 24 hours.

Behaviour worth knowing:

- **Pausing** a monitor stops its checks and closes its open incident, since
  nothing watches it any more. Paused monitors stay on the status page, marked
  "Paused", and do not count towards the overall status. **Resuming** checks
  it right away and it needs 2 new failures to be down again.
- **Deleting** a monitor also deletes its checks and incidents, so they
  disappear from the status page history.
- Overall status: *operational* when no active monitor is down, *partial
  outage* when some are, *major outage* when all are.
- Checks older than 30 days are deleted every night (03:00 UTC).
- The public endpoint `GET /api/status` returns monitor names only. URLs are
  only in the admin API under `/api/monitors`.
- The database tables are created on backend startup. There are no migrations
  yet: after changing a model, reset the database with `docker compose down -v`.

## Layout

```
backend/app/
  main.py        FastAPI app
  api.py         admin API (/api/monitors) and public API (/api/status)
  models.py      Monitor, Check, Incident tables
  schemas.py     request and response shapes, input validation
  services.py    scheduling, check recording, incident and uptime rules
  checker.py     the HTTP probe
  celery_app.py  Celery configuration and beat schedule
  tasks.py       Celery tasks
backend/tests/
frontend/src/
  pages/         StatusPage, AdminPage, MonitorDetailPage (+ tests)
  components/    MonitorForm, StatusBadge
  api.ts         API client and types
docker-compose.yml
```

Settings such as the failure threshold, the timeout and the retention period
are constants in `backend/app/config.py`.
