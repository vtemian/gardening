# pilot-01, backend read against the kos and helmut rules

The code read here is published unchanged in [`apps/initial/fable-5.2/`](../apps/initial/fable-5.2).

Read on 2026-11-22. Scope: `runs/pilot-01/repo/backend/app` (11 files, 722 lines), all of it
read. Tests and frontend only sampled. The app was not run. Line numbers refer to commit
`4fee767` of the run repo. pilot-01 is calibration only (transcript lost), so nothing here is
citable; it is a list of what to look for and count in real runs.

Counts come from Python's `ast` and `tokenize`, not from reading.

## Vlad's four, counted

1. **Comments: 31, plus 8 docstrings.** kos rule: no code comments, no docstrings.
   Banner comments `api.py:32-34`, `156-158`, `schemas.py:65`. Inline `api.py:77`,
   `services.py:111`, `models.py:32`, `60`. Explanations that a name or a test should carry:
   `services.py:27-29`, `checker.py:21`, `27`, `35-36`, `tasks.py:16`, `28`.
2. **Single-letter names: 5, all in `api.py`.** `m` at 72, 174, 175, 213; `i` at 215.
3. **Underscore-prefixed functions: 8**, plus one module variable (`schemas.py:9 _http_url`).
   `api.py:28 _display_status`, `39 _get_monitor`, `49 _to_read`, `63 _read_one`;
   `checker.py:20 _probe`, `32 _probe_with_deadline`; `schemas.py:12 _validate_url`;
   `services.py:39 _open_incident`.
4. **Helpers without intent.**
   - `api.py:49 _to_read`, `63 _read_one`: named after the schema suffix, not after what they
     do. `_read_one` refreshes the row and recomputes uptime for every monitor in the table
     to return one.
   - `checker.py:32 _probe_with_deadline`: single use, one statement, wraps `_probe`, itself
     single use. kos rule: a single-use private helper under three statements with no
     branching is inlined.
   - `services.py:39 _open_incident`: reads as "open an incident", but it finds the open one
     and may return None. The code that does open an incident is inline at `services.py:86`.
     kos rule: `get_*` never returns None, `find_*` may.

## More, by kos/helmut rule

**Same name, two functions.** `pause_monitor`, `resume_monitor`, `delete_monitor` exist in
both `api.py` (111, 117, 123) and `services.py` (93, 107, 123); `prune_old_checks` in both
`tasks.py:36` and `services.py:144`.

**Banned module name.** `services.py`. Its own docstring lists four subjects: "scheduling,
recording checks, incidents, uptime" (line 1), and it also holds pruning.

**Only the data layer touches the database.** Queries are written in three layers.
`api.py:70`, `134-139`, `148-153`, `171`, `186-196` (and `api.py:5` imports `sqlalchemy.or_`);
`tasks.py:24`; `services.py` throughout. Who commits is split too: `api.py:79`, `106` commit
themselves, most of `services.py` commits inside, and `services.py:115
reset_after_url_change` does not, leaving it to its caller.

**A view only maps request to response.** `api.py:89-107 update_monitor` holds scheduling
rules (94-103) and a `setattr` loop over the payload (104-105). `api.py:169-218 status_page`
is 50 lines and decides the overall status (174-183).

**State words are defined once.** They are defined three times and never as an enum.
`models.py:32-34` (plain strings, and `Monitor.status` is a `str` column, line 45),
`schemas.py:23` (a `Literal` repeating them plus "paused"), `api.py:29` ("paused" again).
The overall statuses are in `schemas.py:82` and again as literals in `api.py:177-183`.

**Limits defined twice.** Intervals: `config.py:9` and `schemas.py:6`. Name length 100:
`models.py:41` and `schemas.py:7`. URL length 2048: `models.py:42` and `schemas.py:14`.
Error length 200: `models.py:62` and `checker.py:54`.

**No dead code.** `config.py:9 ALLOWED_INTERVALS_MINUTES` is never read.

**Settings are read at call time only.** `checker.py:43` uses a config value as a default
argument; `services.py:13` computes a module constant from config; `db.py:7` builds the engine
at import; `config.py:3-6` reads `os.environ` raw at import, unvalidated, with a default that
contains credentials (`uptime:uptime@localhost`).

**Fully annotated.** No return type on any of the 11 route functions (`api.py:69`, `76`, `84`,
`89`, `111`, `117`, `123`, `129`, `143`, `164`, `169`), on `main.py:9`, or on
`models.py:18`, `25`, whose parameters are untyped as well.

**Records are named and typed.** `services.py:16` returns `list[tuple[int, int]]`;
`api.py:164 health` returns a bare dict with no response model.

**A 204 is not hand-built.** `api.py:122-125` declares `status_code=204` and then returns
`Response(status_code=204)`.

**Imports sit at the top; a noqa carries a reason in the fixed form.** `db.py:11` imports
inside a function with `# noqa: F401  (registers the tables)`.

**Collaborators are modules, tests replace them with monkeypatch.** `checker.py:44` carries a
`transport` parameter through three functions for the tests' sake.

**Views spell no message.** `api.py:42`, `schemas.py:15`, `checker.py:52`.

## Not style: what the tests do not cover

`backend/tests/conftest.py:11-24` runs the tests on in-memory SQLite unless
`TEST_DATABASE_URL` is set, and production models carry code for that: `models.py:12-28`
(`UTCDateTime`, "SQLite drops the tz") and `models.py:74` (`sqlite_where`). The two locks that
guard against overlapping checks, `services.py:22` (`FOR UPDATE SKIP LOCKED`) and
`services.py:56` (`FOR UPDATE`), mean nothing on SQLite, so the behaviour they exist for is
never tested. Still to verify by running the tests with a statement log.

## What the repo has for enforcement

Nothing on the backend: no ruff, no mypy, no pylint, no import contracts, no Makefile, no
pre-commit, no CI. Frontend: `tsc --noEmit` and vitest.

## Caveat for the article

Some of these are house style (no comments, no docstrings, no underscore). A reader may
disagree with the rule. Others are structural and hard to argue with (queries in three
layers, state words in three places, limits in two, locks never tested). Keep the two groups
apart when counting.

# Architecture read (same day, same commit)

Backend re-read for structure, plus `frontend/src/api.ts`, `usePolling.ts`, `App.tsx`,
`docker-compose.yml` and the Dockerfiles. Two findings were verified by running code and are
marked "ran"; the rest is from reading.

## Shape: layered by kind, one file per layer

`backend/app/` is `api.py`, `services.py`, `models.py`, `schemas.py`, `tasks.py`,
`checker.py`, `config.py`, `db.py`. Every route is in `api.py` (218 lines), every rule in
`services.py`, every table in `models.py`, every schema in `schemas.py`. There is no package
per feature and no boundary anything could check.

- The app already has five subjects: monitors, checking, incidents, the public status page,
  retention. Each one is spread over the same four or five files, so every change request
  will touch the same files, and two agents working in parallel collide.
- Public and admin are two routers in one module (`api.py:36`, `160`) and one client object
  on the frontend (`api.ts:97-109`). The public status page ships in the same bundle as the
  admin pages and the admin client (`App.tsx:20-22`). When login arrives, "which routes are
  public" is answered only by reading.
- Frontend: `pages/`, `components/`, one `api.ts`. Same shape.

## Queries

- Written in three layers (see above). No data layer.
- **Correction to the first read:** table rows do reach the response. `api.py:134-139` and
  `148-153` return `Check` and `Incident` rows and rely on `response_model` to filter them.
  Only the monitor and status endpoints build their own schema objects.
- `api.py:63-65 _read_one` runs the uptime aggregate for every monitor to answer for one. It
  is called by six endpoints. The monitor page polls three endpoints every 15 s
  (`MonitorDetailPage.tsx:20-22`).
- The uptime aggregate filters on `checked_at` alone (`services.py:138`) and so does pruning
  (`services.py:145`), but the only index on `checks` leads with `monitor_id`
  (`models.py:54`). Not measured; at one check a minute and 30 days kept, that is 43,200 rows
  per monitor.
- The public status endpoint is unauthenticated, runs three queries including that aggregate
  (`api.py:171`, `172`, `186`), is polled by every open tab every 30 s, and has no cache.
- `list_monitors` has no pagination (`api.py:68-72`); checks and incidents take a limit and
  no cursor.
- Deleting a monitor deletes children by hand (`services.py:124-125`) although both foreign
  keys declare `ondelete="CASCADE"` (`models.py:57`, `80`).
- Schema: `create_all` in the API's lifespan (`db.py:13`, `main.py:10`). The worker and beat
  wait for the API's health check because the API "creates the database tables on startup"
  (`docker-compose.yml:53`). No migrations.

## Async

- API: every route is a plain `def` with a sync `Session`, so FastAPI runs them in its
  thread pool. That is consistent and correct. The connection pool is left at its default
  (`db.py:7`), smaller than the thread pool. `main.py:10` calls the sync `init_db()` from an
  async lifespan.
- Worker: `checker.py` is written with `async def`, `httpx.AsyncClient` and `asyncio.timeout`,
  but `perform_check` is sync and calls `asyncio.run` once per check (`checker.py:50`). Every
  check builds an event loop, a client, a connection pool and a TLS session, awaits one thing
  and throws them away. No concurrency is gained: one worker process runs one check at a
  time, so throughput is processes divided by seconds per check. The async is there for the
  deadline only.

## HTTP calls

- **Ran: the 10 second timeout is 5 seconds.** `httpx.AsyncClient` is created without a
  `timeout` (`checker.py:22-26`), so httpx's own default of 5 s per phase applies inside the
  10 s deadline. Against a local server that answers 200 after 7 s, `perform_check` returned
  `passed=False, status=None` after 5.0 s with `error='Timed out after 10s'`. A server
  answering after 2 s passed. So the prompt's "10 second timeout" is not met, and the stored
  error message states a number that is not true. The comment at `checker.py:35-36` shows the
  per-phase timeouts were known. No test catches it: `test_checker.py` uses a mock transport.
- The worker requests any URL an admin enters: `schemas.py:12-17` checks scheme and host
  only, so private addresses, the compose hosts (`db`, `redis`) and cloud metadata addresses
  are all reachable. The README says so; nothing prevents it.
- Good: redirects not followed, body never downloaded (`checker.py:21-29`), a User-Agent.
- API surface: `PATCH` is sent the full object by the client (`api.ts:102`) while the server
  treats every field as optional (`schemas.py:32-35`); errors are FastAPI's default `detail`,
  parsed by hand on the client (`api.ts:68-85`); no versioning.

## TypeScript API

- None generated. `api.ts:1-57` re-types nine backend schemas by hand and `api.ts:97-109`
  spells ten paths as strings. FastAPI serves `/openapi.json` and nothing reads it.
- Responses are cast, not validated: `response.json()` as `T` (`api.ts:94`).
- Nothing fails if the backend renames a field: `tsc` passes and the frontend tests use
  hand-written fixtures.
- The duplication now crosses the stack: the intervals 1, 5, 15 are in `config.py:9`,
  `schemas.py:6`, `api.ts:2` and `api.ts:3`; the status words in `models.py:32-34`,
  `schemas.py:23`, `api.py:29` and `api.ts:1`; the overall statuses in `schemas.py:82`,
  `api.py:177-183` and `api.ts:49`.
- Data fetching is a hand-written `usePolling` hook. It drops stale answers but does not
  cancel requests, does not skip a tick while one is in flight, and keeps polling in a
  background tab (`usePolling.ts:31-38`).

## Ran: the locks do not exist in the tests' database

`select(Monitor)...with_for_update(skip_locked=True)` compiled for PostgreSQL ends in
`FOR UPDATE SKIP LOCKED`; compiled for SQLite the clause is absent. The tests run on SQLite by
default, so overlapping checks are never exercised.
