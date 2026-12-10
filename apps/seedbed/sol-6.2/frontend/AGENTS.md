# Frontend quality gate

Run `npm run check` from `frontend/` with Node 22.18 or newer. It runs all 46 Seedbed checks and the tests.
Use `npm run lint` for Seedbed alone and `npm run typecheck` for the standalone compiler check.

- `format` checks the frontend files with oxfmt.
- `oxlint` applies the strict reference rules and requires type-aware linting.
- `tsc` checks the frontend with the strict compiler flags.
- `unused` uses Knip to find unused files, exports, and dependencies.
- `imports` checks cycles, unresolved imports, orphan files, and production imports of tests.
- `no_comments` allows only supported tool directives.
- `no_docstrings` forbids JSDoc blocks.
- `suppressions` requires rule names and reasons for suppressions.
- `names` requires descriptive names and consistent lookup return contracts.
- `private_names` checks leading underscores.
- `boolean_names` requires values holding booleans to have Boolean prefixes.
- `generic_names` requires type parameter names such as `TResponse`.
- `file_names` requires kebab-case source filenames.
- `function_size` limits functions to 60 nonblank lines and eight local names.
- `cognitive_complexity` limits each function to a score of 15.
- `nesting` limits control flow to one level.
- `short_funcs` flags small private helpers with a single call site.
- `one_liners` flags named one-statement production functions that can be inlined.
- `classes` allows error classes and declared adapters.
- `blank_after_def` puts a function body immediately after its signature.
- `blank_after_return` separates returning blocks from the next statement.
- `blank_before_return` separates returns and throws from prior statements.
- `block_spacing` separates blocks from surrounding statements.
- `named_intermediates` requires named fallbacks and flags mutating callbacks.
- `nested_sequences` requires named fields for records.
- `no_any` checks for explicit `any` in production.
- `no_cast` checks type assertions and non-null assertions.
- `no_enums` requires a union or constant object in place of enums.
- `no_coercion` requires parsing at the input boundary.
- `no_deps_bags` requires passing specific dependencies.
- `sql_text` restricts SQL strings to configured owners.
- `tool_calls` checks configured external command owners. Register an owner when introducing a spawn.
- `jsx_handlers` moves multi-statement handlers out of JSX attributes.
- `handler_names` uses `handle*` for handlers and `on*` for callback props.
- `component_files` requires one component per file and matches the component name to the file.
- `props_names` names a component's props type after the component.
- `no_react_fc` types component parameters directly.
- `state_from_props` requires initial props to state their purpose.
- `hook_returns` requires named fields in custom hook returns.
- `components_never_await` keeps asynchronous work in TypeScript modules.
- `hooks_in_containers` keeps stateful hooks in containers or custom hooks.
- `raw_controls` keeps low-level form controls in `src/ui`.
- `toasts_in_mutations` limits toasts to mutation callbacks.
- `inline_styles` keeps styling in CSS and the HTML entry compatible with a strict CSP.
- `query_states` checks polling and query error handling and requires colocated 5xx tests.
- `generated_wire_types` requires generated response types at API and polling call sites.

Regenerate `src/wire-types.ts` with `npm run generate:wire` after changing the backend's Pydantic schemas.
The generator uses a Python environment with the backend's Pydantic dependency. Set `PYTHON` to that interpreter
if needed. Knip's `oxlint-tsgolint` exception covers the binary invoked indirectly by the type-aware lint check.

Fix new findings in the code. Reserve `baseline --force` for changes to a check's finding messages.
Use an allowlist only for a runtime or framework requirement, with a reason beside the entry.

The baseline keeps the shared JSON response assertion to preserve the existing server-trust contract.
The two checks that flag it are `no_cast` and oxlint's `no-unsafe-type-assertion`.
Oxlint also records the existing stringification of malformed validation messages, the initial focus on the
monitor name, and the refresh revision that intentionally restarts polling after a successful update.
