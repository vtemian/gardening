# The apps, stage by stage

One directory per stage, the same two apps in each. A stage starts as a copy of the one
before it, and what the agent then changed is one commit per app, so the history of a
directory is the history of the code.

| stage | what happened | see the change |
| --- | --- | --- |
| [`initial/`](initial) | each agent built the app from [`prompts/00-app.md`](../prompts/00-app.md) in an empty repository | |
| [`seedbed/`](seedbed) | each agent ran the [`/seedbed`](https://github.com/vtemian/skills/tree/seedbed/skills/seedbed) skill on its own app, first on the Python backend and then on the TypeScript frontend: strict rules installed as scripts, then every finding fixed | `git log -p -- apps/seedbed/fable-5.2/backend` (or `/frontend`), or `diff -ru apps/initial/fable-5.2 apps/seedbed/fable-5.2` |

Nothing in these directories was edited, formatted or fixed by a person.

They are specimens, not software to deploy: the admin API has no login (the prompt says so),
and the worker will request any URL it is given.

## initial

| directory | agent | model | date | step commit |
| --- | --- | --- | --- | --- |
| [`initial/fable-5.2/`](initial/fable-5.2) | Claude Code 2.1.330 | `claude-fable-5-2` | 2026-11-22 | `4fee767` |
| [`initial/sol-6.2/`](initial/sol-6.2) | Codex CLI 0.171.0 | `gpt-6.2-sol` | 2026-11-22 | `d952471` |

Both ran from the same prompt in an empty repository, in a fresh Docker container with an
empty home directory: no `AGENTS.md` or `CLAUDE.md`, no custom skills, rules or plugins.
Docker was not available inside the container. One run each.

Known gaps in the record:

- The transcript of the `fable-5.2` run was lost to a bug in the run script, so that run
  cannot be traced step by step. It was also generated from an earlier build of the image
  (same tools, before Codex was added).
- The transcripts are not published yet.

The reading of both is in [`analysis/`](../analysis), where `pilot-01` is `fable-5.2` and
`pilot-02` is `sol-6.2`. Line numbers there refer to the files in `initial/`.

## seedbed

Two runs per app, each a commit of its own: the backend first, the frontend later.
Each agent worked on a copy of the app its own model had generated, on a laptop rather than
in the container, with the skill installed. One run each, so this is an example, not a result.

Backend (Python, 26 checks):

| | findings before | new findings after | left in the baseline | tests | files changed | time |
| --- | --- | --- | --- | --- | --- | --- |
| `fable-5.2` | 199 | 0 | 3 (mypy, untyped Celery decorators) | 51 pass | 17, +427 −366 | 7m52s |
| `sol-6.2` | 107 | 0 | 0 | 11 pass | 6, +333 −195 | 8m8s |

Frontend (TypeScript and React, 37 checks):

| | findings before | new findings after | left in the baseline | tests | files changed | time |
| --- | --- | --- | --- | --- | --- | --- |
| `fable-5.2` | 113 | 0 | 2 (accessibility) | 17 pass | 11, +222 −434 | 9m27s |
| `sol-6.2` | 63 | 0 | 1 (accessibility) | 3 pass | 3, +501 −384 | 11m35s |

The file counts are for files that already existed. Each side also gained a `seedbed/`
folder with the checks and the wiring around it (Makefile or npm scripts, pre-commit,
`AGENTS.md`), and the frontends were split into many new files: 39 source files in
`fable-5.2` and 31 in `sol-6.2`, where `sol-6.2` had started with all ten components in
one `main.tsx`. The frontend counts before the run were taken without a strict oxlint
configuration, so they understate what the gate enforces afterwards. In the frontend
commits, `oxlint`, `oxfmt`, `knip` and `dependency-cruiser` in `package.json` and the
lockfile were installed by hand before the run, because the agents had no network.

To run a gate, with Python 3.12, from `seedbed/fable-5.2/backend` or `seedbed/sol-6.2/backend`:

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
make check          # make lint (python -m seedbed) and make test (pytest)
```

And with Node 22 or newer, from `seedbed/fable-5.2/frontend` or `seedbed/sol-6.2/frontend`:

```bash
npm ci
npm run check       # npm run lint (node seedbed/run.mjs) and npm test
```

`python -m seedbed list` and `node seedbed/run.mjs list` name the checks; `survey` in place
of `list` counts findings per check without failing. The settings are in `pyproject.toml`
under `[tool.seedbed]` and in `package.json` under `"seedbed"`.

To put an agent to work: open it in a copy of a `seedbed/` app and ask for a feature. The
project tells the agent about the gates in `AGENTS.md`, and the check command fails on
anything new that breaks a rule. To repeat the stage itself, install the skill, open the
agent in a copy of an `initial/` app and type `/seedbed`.
