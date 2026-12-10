# Uptime

A local uptime monitor with a public status page, an open admin UI, and scheduled HTTP checks.

## Run locally

Install Docker with the Compose plugin, then run from the project root.

```sh
docker compose up
```

- Public status page at [localhost:5173](http://localhost:5173)
- Monitor administration at [localhost:5173/admin](http://localhost:5173/admin)
- FastAPI API documentation at [localhost:8000/docs](http://localhost:8000/docs)

Add an HTTP or HTTPS endpoint from the admin page to start monitoring. New and resumed monitors are eligible for a check immediately. Celery Beat looks for due monitors every five seconds. Checks run in the worker container, so use a URL it can reach. For another Compose service use its service name and container port. For a server running on your host, use `host.docker.internal` on Docker Desktop. On Linux, add `extra_hosts: ["host.docker.internal:host-gateway"]` to the worker service if you want to use that name.

FastAPI, the Celery worker, and Beat reload on backend source changes. Vite hot-reloads frontend changes. PostgreSQL data persists across normal stops and restarts.

The published ports bind to loopback for local development. Anyone who can reach the app can access the admin UI and API. Keep it local until you add access controls.

## Monitoring behavior

- A check sends a GET and measures the time to receive response headers, with a 10-second overall timeout. HTTP 2xx and 3xx responses pass. Redirects are recorded as received. Timeouts and connection errors record a failed check with no HTTP status code.
- Two consecutive failures open one incident. The next passing check resolves it. Pausing suspends checks and excludes the monitor from overall status. Any open incident stays open until a passing check. Deleting a monitor deletes its checks and incidents.
- Uptime is the percentage of recorded checks that passed in the previous 24 hours. A monitor with zero checks in that window shows “No checks.” The incident history covers incidents opened or resolved in the last seven days. Older unresolved incidents still appear under Open incidents.

## Run tests

```sh
docker compose run --rm --no-deps api pytest -q
docker compose run --rm --no-deps frontend npm run build
```

The backend suite uses an isolated SQLite database and simulated HTTP responses. To run it directly with Python 3.11 or newer, install `backend/requirements.txt` into a virtual environment and run `python -m pytest -q` from `backend/`. Run `npm run check` from `frontend/` to run the frontend quality gate and tests after installing its dependencies. Use `npm run build` to verify the production bundle.

## Backend quality checks

From the repository root, use `backend/.venv` as the development environment:

```sh
backend/.venv/bin/python -m pip install -r backend/requirements.txt -r backend/requirements-dev.txt
backend/.venv/bin/python -m pre_commit install
make -C backend check
```

`make -C backend lint` runs the same Seedbed gate as pre-commit. GitHub Actions
runs the gate and the backend tests on pushes and pull requests.
