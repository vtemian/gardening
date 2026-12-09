# Generated apps

What each agent wrote for [`prompts/00-app.md`](../prompts/00-app.md), copied here unchanged.
Nothing in these two directories was edited, formatted or fixed by a person.

They are specimens, not software to deploy: the admin API has no login (the prompt says so),
and the worker will request any URL it is given.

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
`pilot-02` is `sol-6.2`. Line numbers there refer to the files here.
