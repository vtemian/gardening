# Frontend quality gate

Run `npm run check` from `frontend/` with Node.js 22.12 or a newer supported release.
It runs Seedbed and the Node test suite. Use `npm run lint` for Seedbed and
`npm run typecheck` for TypeScript alone.

- `format` checks oxfmt formatting.
- `oxlint` applies the configured correctness, suspicious, performance, React, and accessibility rules.
- `tsc` checks strict TypeScript types.
- `unused` detects unused files, exports, and dependencies with Knip.
- `imports` checks cycles, unresolved imports, orphan modules, test imports, and the independence of `src/ui`.
- `no_comments` permits supported tooling directives.
- `no_docstrings` forbids JSDoc blocks.
- `suppressions` requires a reason and applicable rule codes for supported suppressions.
- `names` requires descriptive names and consistent lookup return contracts.
- `private_names` checks leading underscores.
- `function_size` limits functions to 60 nonblank lines and eight local names.
- `cognitive_complexity` limits each function to a score of 15.
- `nesting` limits control flow to one level.
- `short_funcs` flags small private helpers with a single call site.
- `one_liners` flags named one-statement production functions that can be inlined.
- `classes` allows errors and declared adapters.
- `blank_after_def` puts a function body immediately after its signature.
- `blank_after_return` separates returning blocks from the next statement.
- `blank_before_return` separates returns and throws from preceding statements.
- `block_spacing` separates control blocks from surrounding statements.
- `named_intermediates` names fallbacks and flags callbacks that mutate their arguments.
- `nested_sequences` requires named fields for records.
- `no_any` checks explicit `any`.
- `no_cast` checks type assertions and non-null assertions.
- `no_coercion` requires parsing at the input boundary.
- `no_deps_bags` requires passing specific dependencies.
- `sql_text` restricts SQL strings to configured owners.
- `tool_calls` checks external commands with configured owners. Register owners when adding a command.
- `jsx_handlers` requires named JSX handlers when they have a block body.
- `component_files` requires one component per TSX file, with matching names.
- `components_never_await` keeps asynchronous logic in TypeScript modules.
- `hooks_in_containers` keeps stateful hooks in container components.
- `raw_controls` keeps native inputs, selects, textareas, and SVG markup in `src/ui`.
- `toasts_in_mutations` keeps toast calls in mutation callbacks.
- `inline_styles` restricts JSX inline styles and checks the HTML entry point.
- `query_states` checks error handling and a sibling 5xx test for each query, including `useApi`.
- `generated_wire_types` requires generated result types for `api` and `useApi` calls.

Fix new findings in the code. Reserve `baseline --force` for changed check
messages. Add an allowlist entry only when a runtime or framework contract
requires an exception, and record the reason beside the entry.

The baseline retains the form's existing autofocus on the monitor name field.

Regenerate the API types after changing the backend's Pydantic schemas. Use
the backend's existing Python environment and run these commands from
`frontend/`.

```sh
PYTHONPATH=../backend ../backend/.venv/bin/python -B scripts/generate-wire-types.py
```
