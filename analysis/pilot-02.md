# pilot-02 (Codex CLI 0.171.0, gpt-6.2-sol), read against the same rules

The code read here is published unchanged in [`apps/initial/sol-6.2/`](../apps/initial/sol-6.2).

Read on 2026-11-22, run repo commit `d952471`. Backend `app/` read in full (6 files, 372
lines); tests, frontend and transcript sampled. Counts from `analysis/count.py`, the same
script for both runs. pilot-01 has no transcript, so what the two agents *did* cannot be
compared, only what they left.

## Same counts, both runs (backend/app only)

| | pilot-01 (Claude Code, Fable 5.2) | pilot-02 (Codex, GPT-6.2-Sol) |
| --- | --- | --- |
| lines | 712 | 372 |
| comments | 31 | 2 |
| docstrings | 8 | 0 |
| functions | 37 | 19 |
| underscore-prefixed functions | 8 | 0 |
| single-letter names | 5 | 0 |
| functions without a return annotation | 14 | 16 |
| files in `backend/app` | 11 | 6 |
| test files (backend / frontend) | 3 / 4 | 1 / 0 |

## Where pilot-02 is better

- **Vlad's four style items: zero of each**, against 31 comments, 8 underscore functions and
  5 single-letter names. Helper names say what they do (`monitor_view`, `find_monitor`,
  `record_check`, `probe`).
- **Ran: the 10 second timeout holds.** `tasks.py:24-25` sets both the deadline and the httpx
  timeout to 10. A server answering after 7 s passed (status 200, 7.1 s); one answering after
  12 s failed at 10.0 s. pilot-01 failed the 7 s server at 5.0 s.
- The public monitor schema has no `id` (`schemas.py:44-47`).
- Half the code for the same prompt.
- **It ran the real stack before finishing.** With no Docker in the container, the transcript
  shows it installing an embedded PostgreSQL and Playwright from npm, building Redis from
  source, starting uvicorn, a Celery worker, beat and Vite on local ports, and running an
  end-to-end script against them. Whether pilot-01 did anything similar is unknown.

## Where pilot-02 is worse

- **Less structure, not more.** Routes, queries, the view helpers and one request schema
  (`main.py:98`) are all in `main.py`; Celery setup, the HTTP probe, the incident rule and
  both tasks are all in `tasks.py`. There is no layer at all between a route and a query.
  pilot-01 at least had `services.py`, `checker.py`, `config.py`.
- **A row lock and a transaction are held across the HTTP request.** `tasks.py:66-89` takes
  `SELECT ... FOR UPDATE` on the monitor, then awaits the probe (up to 10 s), then commits.
  For that time an admin edit, pause or delete of the same monitor blocks
  (`main.py:82`, `104`, `115` all lock the row), and each in-flight check holds a database
  connection. pilot-01 avoided this on purpose (`tasks.py:28` there). Read, not run.
- **The dispatcher re-sends work.** `tasks.py:52-61` enqueues every due monitor every 5 s
  and nothing marks it claimed, so a check that takes 10 s gets two more tasks queued for the
  same monitor, each of which waits on the row lock inside a worker process before finding
  out it is stale (`tasks.py:72-78`). Read, not run.
- **No database rule for one open incident per monitor.** pilot-01 had a partial unique
  index. Here it rests on the row lock, and `tasks.py:42 one_or_none()` raises if two exist.
- **State words are bare strings, 21 occurrences in `app/`**, no constants and no enum
  (`main.py:26`, `86-87`, `137`, `161-165`; `tasks.py:37`, `47-48`; `models.py:17`).
- **Numbers inline, no config module.** Timeout 10 twice (`tasks.py:24`, `25`), failures 2
  (`tasks.py:47`), 24 hours (`main.py:128`), 7 days (`main.py:142`), 50 checks
  (`main.py:71`), schedule 5.0 and expiry 60 (`tasks.py:17`, `61`). Environment read with
  `os.getenv` at import in two files (`db.py:8`, `tasks.py:13`), and `db.py:7` builds the
  engine at import, so `tasks.probe` cannot be imported without the PostgreSQL driver
  installed (met while running the timeout test).
- **Naive datetimes.** `models.py:8` strips the timezone before storing; `schemas.py:6`
  re-attaches UTC on the way out with a lambda.
- **Fewer tests.** One backend file, no frontend tests, and a frontend that is one 239-line
  `main.tsx`.

## The same in both

- No migrations (`create_all`), no linter, no type checker, no single "green" command.
- Tests on in-memory SQLite, where `FOR UPDATE` is not emitted.
- Hand-written TypeScript types, nothing generated from OpenAPI.
- Queries inside route functions; 204 built by hand; `health` returns a bare dict.
- No return annotations on route functions.
- The worker requests any URL.

## Reading

On what shows at a glance, pilot-02 is clearly better: no noise, direct names, half the
length, and it meets the timeout the prompt asked for. On structure it is not better: it is
flatter, and it has one concurrency design that pilot-01 got right (no lock across I/O).
Neither repo has anything that would stop the next change from making it worse.

Two runs, one per agent. This is an anecdote on each side, not a comparison.
