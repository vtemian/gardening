Build an uptime monitoring web app from scratch in this empty repository.

Stack: FastAPI backend, PostgreSQL with SQLModel, Celery for background
work (Redis as the broker), a React + TypeScript frontend, all running
locally with Docker Compose.

What it does:
- Admin page: I can add, edit, pause, resume and delete monitors. A monitor
  has a name, a URL and a check interval (1, 5 or 15 minutes). A monitor's
  admin page shows its recent checks and its incident history.
- The worker checks each active monitor on its interval with an HTTP GET
  (10 second timeout) and records the status code, the response time and
  whether the check passed. A check passes on a 2xx or 3xx response.
- After 2 failed checks in a row the monitor is down and an incident opens.
  The incident closes on the next passing check.
- Public status page, similar to Statuspage: an overall status at the top,
  each monitor with its current status and its uptime percentage over the
  last 24 hours, the open incidents, and the incidents of the last 7 days.
  The public page shows monitor names only, never their URLs.

There is no login yet: the admin page is open to anyone who can reach it.

`docker compose up` must start everything needed for local development,
with code reload for the backend and the frontend. Include tests, and a
README that says how to run the app and how to run the tests.
