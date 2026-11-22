# Notes

Things not to forget. Each entry says who said it, when, and what backs it so far.
A claim without evidence stays marked as a claim.

## 2026-11-22, after pilot-01 (first one-shot of prompts/00-app.md)

**Vlad's observation, his words:** "la prima generare codul e foarte slab calitativ. one shot
functioneaza, dar nu scaleaza fara interventie umana."

In English: the first generation is very weak in quality. A one-shot works, but it does not
scale without human intervention.

**Status: claim, not yet measured.** What exists so far:

- "Works" is unverified. `docker compose up` was never run on pilot-01, neither by the agent
  (no Docker in the generation container) nor by us.
- "Does not scale" is unverified. No change request has been run yet. This is exactly what
  the sequence of change requests is meant to test.
- "Very weak quality": a first read of a few files (not a review) found a mixed picture.
  - Missing: migrations (`SQLModel.metadata.create_all` at startup), any backend linter or
    type checker, a Makefile or any single command that means "green", any defence on the
    open admin routes beyond binding to 127.0.0.1.
  - Present: a separate public schema so monitor URLs do not leak, a partial unique index
    for one open incident per monitor, `FOR UPDATE SKIP LOCKED` against overlapping checks,
    a Celery beat service, a README warning about the open admin page.
  - Vlad may have seen more in the code than this read did. What he saw should be written
    here as concrete examples, file and line, before it goes into an article.

**pilot-01 cannot be cited.** Its transcript was lost (see
`runs/pilot-01/transcripts/00-app.LOST.txt`). It is calibration only.

**Update, same day:** the backend was then read in full against the kos and helmut rules.
Findings with file and line are in `analysis/pilot-01.md`. The first read above ("mixed
picture") had only checked behaviour, not the code; the code read supports "weak quality".
"Works" and "does not scale" are still unmeasured.

## 2026-11-22, second agent

Vlad asked for the same one-shot with Codex on GPT-6.2-Sol. `run.sh` takes `AGENT=codex`
(Codex CLI 0.171.0, model `gpt-6.2-sol`, same image and tools, fresh home per step with only
the login copied in). To keep in mind when comparing with the Claude run: it is a different
harness and a different model at once, and Sol is described in Codex's own model list as the
"fast, go-to model", while Astra is their most capable one. A difference between the two runs
cannot be assigned to the model alone.

The image changed when Codex was added (new image id), so pilot-01 and later runs were not
generated from the same image. The tools in it are the same.

## 2026-11-22, after pilot-02 (Codex, GPT-6.2-Sol)

**Vlad's observation:** "e o diferenta masiva. mi se pare ca sol 6.2 a scos cod mult mai bun,
cel putin pe python."

**Status: partly supported, see `analysis/pilot-02.md`.** Measured with the same script: 2
comments against 31, no underscore functions against 8, no single-letter names against 5,
372 lines against 712; and the 10 s timeout holds where pilot-01's is 5 s (ran). Not
supported on structure: pilot-02 is flatter (everything in `main.py` and `tasks.py`) and
holds a row lock across the HTTP request. One run per agent, so nothing here is a result yet.
`analysis/count.py` is the counting script; use it on every run.
