# seedbed: before and after

The two generated apps from [`apps/`](../apps), and what each agent left after it ran the
[`/seedbed`](https://github.com/vtemian/skills/tree/seedbed/skills/seedbed) skill on a copy.
The skill installs strict, deterministic Python rules as small scripts (ruff, mypy, vulture
and 22 AST checks) and the agent then fixes what they find.

| directory | what it is |
| --- | --- |
| [`before/fable-5.2`](before/fable-5.2) | the app as Claude Code with `claude-fable-5-2` generated it, same files as `apps/fable-5.2` |
| [`before/sol-6.2`](before/sol-6.2) | the app as Codex CLI with `gpt-6.2-sol` generated it, same files as `apps/sol-6.2` |
| [`after/fable-5.2`](after/fable-5.2) | `before/fable-5.2` after Claude Code with `claude-fable-5-2` ran `/seedbed` |
| [`after/sol-6.2`](after/sol-6.2) | `before/sol-6.2` after Codex CLI with `gpt-6.2-sol` ran `/seedbed` |
| [`planted`](planted) | `after/fable-5.2` with one function added by hand, so the gate fails |

Each agent worked on the app its own model had generated. One run each, so this is an
example, not a result.

| | findings before | new findings after | left in the baseline | tests | files changed | time |
| --- | --- | --- | --- | --- | --- | --- |
| fable 5.2 | 199 | 0 | 3 (mypy, untyped Celery decorators) | 51 pass | 17, +427 −366 | 7m52s |
| sol 6.2 | 107 | 0 | 0 | 11 pass | 6, +333 −195 | 8m8s |

Nothing in `before/` or `after/` was edited by a person. `planted` is the exception: its
`_latest_passed` function at the end of `backend/app/services.py` is hand-written, and its
`backend/seedbed/` folder is a newer copy of the skill's scripts (26 checks instead of 25).

## Run the gate

Python 3.12. From `after/fable-5.2/backend`, `after/sol-6.2/backend` or `planted/backend`:

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
make check          # make lint (python -m seedbed) and make test (pytest)
```

`python -m seedbed list` names the checks, `python -m seedbed survey` counts findings per
check without failing. The settings are in `pyproject.toml` under `[tool.seedbed]`, and what
the existing code is still allowed to violate is in `seedbed/baseline.json`.

In `planted`, `make lint` fails with one new finding. That is the point of it.

## Put an agent to work

To repeat the run on a `before/` copy, install the skill and ask for it:

```bash
git clone -b seedbed https://github.com/vtemian/skills
ln -s "$PWD/skills/skills/seedbed" ~/.claude/skills/seedbed    # or ~/.codex/skills/seedbed
```

Then open the agent in a copy of `before/fable-5.2` or `before/sol-6.2` and type `/seedbed`.

To see the rules hold, open an agent in an `after/` copy and ask for a feature. The project
tells the agent about the gate in `AGENTS.md`, and `make check` fails on anything new that
breaks a rule.

## Compare

```bash
diff -ru before/fable-5.2/backend/app after/fable-5.2/backend/app
diff -ru before/sol-6.2/backend/app after/sol-6.2/backend/app
```

The apps are specimens, not software to deploy: the admin API has no login, and the worker
will request any URL it is given.
