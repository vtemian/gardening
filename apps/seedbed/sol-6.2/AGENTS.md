# Backend quality gate

Run `make -C backend check` from the repository root. It runs Seedbed and pytest
using `backend/.venv/bin/python`. Use `make -C backend lint` for Seedbed alone.

Seedbed checks `backend/app` and `backend/tests`, with strict mypy and the
production-specific rules scoped to `backend/app`.

- `format` checks Ruff formatting.
- `ruff` applies the configured lint rules.
- `mypy` checks production types in strict mode.
- `no_comments` permits shebangs and supported tool directives with reasons.
- `no_docstrings` keeps documentation out of source docstrings.
- `noqa` requires rule codes and a reason for suppressions.
- `names` requires descriptive names and consistent lookup return contracts.
- `private_names` checks leading underscores on definitions and attributes.
- `function_size` limits functions to 40 nonblank lines and eight local names.
- `cognitive_complexity` limits each function to a score of 15.
- `nesting` limits control flow to one level.
- `short_funcs` flags small private helpers with a single call site.
- `one_liners` flags one-statement production functions that can be inlined.
- `classes` allows data models, protocols, exceptions, enums, and declared adapters.
- `blank_after_def` puts the function body immediately after its signature.
- `blank_after_return` separates returning blocks from the next statement.
- `block_spacing` separates control blocks from surrounding statements.
- `unused` uses Vulture to detect unused production code.
- `named_intermediates` requires named fallbacks and flags mutating lambdas.
- `nested_sequences` requires named fields for records.
- `no_any` checks for explicit `Any` in production.
- `no_coercion` requires parsing at the input boundary.
- `no_deps_bags` requires passing specific dependencies.
- `sql_text` restricts raw SQL to the configured database owners.
- `tool_calls` checks external commands with configured owners. Register an owner
  for each external command introduced in production.

Fix new findings in the code. Reserve `baseline --force` for a check whose finding
messages have changed. Add an allowlist entry only when a runtime or framework
contract requires an exception, and record the reason beside the entry.
