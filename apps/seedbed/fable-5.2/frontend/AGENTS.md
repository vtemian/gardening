# Frontend: house rules

One command means green, run from `frontend/`:

```sh
npm run check     # npm run lint (node seedbed/run.mjs) + npm test (vitest)
```

`node seedbed/run.mjs` runs the checks listed under `"seedbed"` in `package.json` against
`seedbed/baseline.ts.json`. A finding that is not in the baseline fails. Each finding prints
`path:line: what is wrong`, and the last line of a check says how to fix that kind.
`node seedbed/run.mjs list` describes every check; `survey --rows` shows what each one finds.

## How the UI is built

- `*-container.tsx` is the only kind of component that calls hooks. It reads data with
  `usePolling`, takes its actions from a `use-*.ts` hook, and passes both as props to a view.
- Every other `.tsx` file is one presentational component named after its file
  (`monitor-row.tsx` holds `MonitorRow`, props type `MonitorRowProps`).
- Anything that awaits, catches or chains a promise lives in a `.ts` file: `api.ts`, a `use-*.ts`
  hook, or `attempt.ts`, which turns a rejected promise into `{ failure: message }`.
- Raw `<input>` and `<select>` exist only in `src/ui/` (`TextField`, `SelectField`).

## What is enforced

- `format`, `oxlint`, `tsc`: `oxfmt`, the strict set in `.oxlintrc.json` (type-aware, through `oxlint-tsgolint`), `tsc --noEmit` with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`.
- `unused`, `imports`: no unused files, exports or dependencies (knip); no cycles, orphans or unresolved imports (`.dependency-cruiser.cjs`).
- `no_comments`, `no_docstrings`, `suppressions`: no comments. Say it in a name, a type or a test. A lint suppression names its rule and a reason; no `@ts-ignore`.
- `names`, `private_names`, `boolean_names`, `generic_names`, `file_names`: no one-letter names; `get*` never returns nothing, `find*` may; no leading underscore; booleans start with `is`/`has`/`should`/`can`; type parameters are `T<Something>`; files are kebab-case.
- `function_size`, `cognitive_complexity`, `nesting`: at most 60 lines and 8 locals, score 15, control flow one level deep.
- `short_funcs`, `one_liners`, `classes`: no helper of one or two statements with a single caller; no one-statement named function; classes only as errors.
- `blank_after_def`, `blank_after_return`, `blank_before_return`, `block_spacing`: no blank line after a signature; a blank line around blocks, after an early return and before a `return`.
- `no_any`, `no_cast`, `no_coercion`, `no_enums`: no `any`, no `as` and no `!`, no `unknown` parameters or convert-with-fallback, no `enum`.
- `nested_sequences`, `named_intermediates`, `no_deps_bags`, `sql_text`, `tool_calls`: no records held by position; name a fallback before reading it; no `*Deps` bags; no SQL text; no spawned programs.
- `jsx_handlers`, `handler_names`, `component_files`, `props_names`, `no_react_fc`, `state_from_props`, `hook_returns`: handlers with a body are named `handle*` above the `return` and passed to `on*` props; one component per file; props are `<Component>Props`; no `React.FC`; state starts from a prop only when it is `initial*`; hooks return objects.
- `components_never_await`, `hooks_in_containers`, `raw_controls`, `inline_styles`: see "How the UI is built"; `style` sets only `--custom-properties`.
- `query_states`: every `usePolling` result reads `error`, and the file's sibling test answers with a 5xx.
- `toasts_in_mutations`, `generated_wire_types`: a toast only inside a mutation (there are none yet); `request<...>` names its wire types from `./generated`.
- Tests are titled `should ... when ...`.

## The baseline is not an escape hatch

- Never run `node seedbed/run.mjs baseline --force` to make a new finding go away. Fix the code.
  Plain `baseline` only records checks that have no entry yet.
- Never add an entry to an allow list (`kept`, `allowed`, `adapters`) to get past a finding in
  code you just wrote. Those lists are for code that cannot follow the rule, and each entry's
  value says what forces the exception.

When a recorded finding is fixed, the gate lowers the baseline by itself; commit that file. In CI
(`CI` set) it never writes, and a baseline that allows more than the code has is a failure.

The baseline holds two things:

- `generated_wire_types`, 10 entries: the wire types in `src/api.ts` are written by hand. There is
  no generated client yet. Generate one from the backend's OpenAPI schema into `src/generated.ts`
  and import the types from there.
- `oxlint`, 1 entry: the empty `<th>` above the row actions in `src/pages/monitor-list.tsx` has no
  label. Naming it changes what a screen reader announces, so it waits for a decision.
