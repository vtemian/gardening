# Frontend: house rules

One command means green, run from `frontend/`:

```sh
npm run check     # npm run lint (node seedbed/run.mjs) + npm test (vitest)
```

`node seedbed/run.mjs` runs the checks listed under `"seedbed"` in `package.json` against
`seedbed/baseline.ts.json`. A finding that is not in the baseline fails. Each finding prints
`path:line: what is wrong`, and the last line of a check says how to fix that kind.
`node seedbed/run.mjs list` describes every check. `npm run format` runs oxfmt.

## How the code is laid out

- `src/api.ts` is the only module that talks to the server and the only one that writes wire types.
  The browser talks to the Vite dev server only; `/api` is proxied to FastAPI (`vite.config.ts`).
- `src/pages/*Container.tsx` and `src/components/*Container.tsx` call hooks and pass what they return
  as props. Every other `.tsx` file is one presentational component named after its file.
- Anything that awaits lives in a `.ts` file: `usePolling.ts` (reads), the `use*Actions.ts` and
  `useMonitorForm.ts` hooks (writes), `attempt.ts` (turns a thrown error into a value).
- `src/ui/` is the UI kit; raw `<input>`, `<select>`, `<textarea>` and `<svg>` appear only there.
- `src/test/` holds the test setup and `mockApi`, which replaces `fetch`: keys are
  `"METHOD /api/path"`, a value is the JSON answer or a function of the request body returning it.

## What is enforced

- `format`, `oxlint`, `tsc`: oxfmt, the strict set in `.oxlintrc.json`, the strict flags in `tsconfig.json`.
- `unused`, `imports`: no dead files, exports or dependencies (knip); no cycles, orphans or unresolved imports (dependency-cruiser).
- `no_comments`, `no_docstrings`, `suppressions`: no comments; a suppression names its rule and a reason.
- `names`, `private_names`: no one-letter or welded names; `get*` never returns nothing, `find*` may; no `*Data`/`*Helper` types; no leading underscore.
- `function_size`, `cognitive_complexity`, `nesting`: at most 60 lines and 8 locals, score 15, control flow one level deep.
- `short_funcs`, `one_liners`, `classes`: no one-call helper under three statements, no one-statement function, classes only as errors.
- `blank_after_def`, `blank_after_return`, `blank_before_return`, `block_spacing`: the vertical shape of a function.
- `no_any`, `no_cast`, `no_coercion`, `nested_sequences`, `named_intermediates`: no `any`, no `as` or `!`, parse unknown data once where it enters, no records by position.
- `no_deps_bags`, `sql_text`, `tool_calls`: no `*Deps` bags, no SQL text, no spawned programs.
- `jsx_handlers`, `component_files`, `components_never_await`, `hooks_in_containers`, `raw_controls`, `inline_styles`: see the layout above.
- `query_states`: every `usePolling` result reads `error`, and the sibling test answers with a 5xx.
- `toasts_in_mutations`, `generated_wire_types`: on, and waiting for a toast library and a generated API client; today only `src/api.ts` may call `request`.

## The baseline is not an escape hatch

- Never run `node seedbed/run.mjs baseline --force` to make a new finding go away. Fix the code.
  Plain `baseline` only records checks that have no entry yet.
- Never add an entry to an allow list (`kept`, `allowed`, `adapters`) to get past a finding in code
  you just wrote. Those lists are for code that cannot follow the rule, and each entry's value says
  what forces the exception.

When a recorded finding is fixed, the gate lowers the baseline by itself; commit that file. In CI
(`CI` set) it never writes, and a baseline that allows more than the code has is a failure.

The baseline holds two `oxlint` entries, both accessibility findings whose fix changes what the page
exposes: the unlabelled actions column header in `MonitorTable.tsx`, and `role="status"` on the
banner in `StatusPage.tsx` (the suggested `<output>` may not contain the `<h1>`).
