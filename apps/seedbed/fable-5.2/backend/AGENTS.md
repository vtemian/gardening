# Backend: house rules

One command means green, run from `backend/`:

```sh
make check        # make lint (python -m seedbed) + make test (pytest)
```

`python -m seedbed` runs the checks listed in `[tool.seedbed]` in `pyproject.toml`
against `seedbed/baseline.json`. A finding that is not in the baseline fails. Each
finding prints `path:line: what is wrong`, and the last line of a check says how to
fix that kind. `python -m seedbed list` describes every check.

## What is enforced

- `format`, `ruff`, `mypy`: `ruff format`, the strict rule set in `[tool.ruff]`, `mypy --strict` on `app/`.
- `no_comments`, `no_docstrings`: none. Say it in a name, a type or a test; system facts go in the README.
- `noqa`: a suppression names its codes and ends with ` - reason`.
- `names`: no one-letter or welded names (`n_items`); `get_*` never returns `None`, `find_*` may.
- `private_names`: no leading underscore on functions, variables or attributes.
- `function_size`, `cognitive_complexity`, `nesting`: at most 40 lines and 8 locals, score 15, control flow one level deep.
- `short_funcs`, `one_liners`: no helper of one or two statements with a single caller; no one-statement function in `app/`.
- `classes`: data shapes only (dataclass, model, exception, enum, NamedTuple); behaviour lives in functions.
- `blank_after_def`, `blank_after_return`, `block_spacing`: no blank line after a signature; a blank line around blocks and after an early return.
- `unused`: no dead code in `app/` (vulture).
- `named_intermediates`, `nested_sequences`: name an `or` fallback before reading it; no records held by position (`list[tuple[int, int]]`).
- `no_any`, `no_coercion`: no `Any`; parse unknown data once where it enters.
- `no_deps_bags`, `sql_text`, `tool_calls`: no `*Deps` bags, no SQL text outside its owners, no spawning external programs outside their owner module.

## The baseline is not an escape hatch

- Never run `python -m seedbed baseline --force` to make a new finding go away. Fix the code.
  Plain `baseline` only records checks that have no entry yet.
- Never add an entry to an allow list (`kept`, `allowed`, `adapters`, `ignore_names`) to get past a
  finding in code you just wrote. Those lists are for code that cannot follow the rule, and each
  entry's value says what forces the exception.

When a recorded finding is fixed, the gate lowers the baseline by itself; commit that file. In CI
(`CI` set) it never writes, and a baseline that allows more than the code has is a failure.

The baseline holds three `mypy` entries: the Celery task decorators in `app/tasks.py` are untyped
because Celery ships no type information.
