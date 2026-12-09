# gardening

What does a coding agent leave behind, and does it hold up when the next change comes?

This repo is an experiment in the open. One prompt asks an agent to build a small web app
from an empty repository. The result is read and measured, and each finding is turned into a
deterministic check. The longer aim is an eval: fixed tasks, repeated runs, automatic scoring
of what the agent wrote and of how it survives a sequence of change requests.

## Status

Early. Two pilot runs exist, one per agent, and both are calibration only: a single run is
an anecdote, and the transcript of the first one was lost. Nothing here is a result yet.

- `prompts/00-app.md`: the task, an uptime monitor (FastAPI, PostgreSQL, SQLModel, Celery,
  React, Docker Compose).
- `analysis/pilot-01.md`: Claude Code 2.1.330 with Claude Fable 5.2.
- `analysis/pilot-02.md`: Codex CLI 0.171.0 with GPT-6.2-Sol, and a side-by-side count.
- `NOTES.md`: observations as they come, each marked as a claim or as measured.

- `apps/fable-5.2` and `apps/sol-6.2`: what each agent wrote, unchanged.
- `seedbed/`: the same two apps before and after each agent ran the `/seedbed` skill on its
  own app, ready to run or to hand to another agent.

The transcripts are not in the repo yet.

## How a run works

Each step runs in a fresh Docker container with an empty home directory, so the agent has no
configuration, memory or history of mine. Docker is not available inside the container.

```bash
docker build -t gardening-gen .

# Claude Code, on a subscription: put the output of `claude setup-token` in .token
./run.sh pilot-01 prompts/00-app.md

# Codex: log in once into .codex-auth, see the top of run.sh
AGENT=codex ./run.sh pilot-02 prompts/00-app.md
```

`run.sh` writes the app to `runs/<name>/repo`, the full transcript and a metadata file beside
it, and commits the app after the step. `progress.py` prints one line per agent action while
it runs. `analysis/count.py` counts the style items for a generated backend.

## Reading the findings

Two kinds of finding are kept apart. Some are house style (no comments, no underscore
helpers), and a reader may disagree with the rule. Others are requirements from the prompt or
plain correctness (a timeout that is half of what was asked, a lock that the tests never
exercise). The rules used for the reading come from my own projects and are named as such.
