#!/usr/bin/env bash
# One generation step: a fresh container, one prompt, one transcript,
# with one progress line per action on the terminal.
#   ./run.sh <run-name> <prompt-file>
#   AGENT=codex ./run.sh <run-name> <prompt-file>
# The app is written to runs/<run-name>/repo, the transcript and the
# metadata beside it.
# AGENT=claude (default): token from $CLAUDE_CODE_OAUTH_TOKEN or .token.
# AGENT=codex: login from .codex-auth/auth.json, made once with
#   mkdir -p .codex-auth && docker run --rm -it -v "$PWD/.codex-auth:/home/node/.codex" \
#     gardening-gen codex login --device-auth
# Only auth.json is copied into a fresh home for each step, so no session,
# history or memory carries over between steps.
set -euo pipefail

# Everything runs inside main, called on the last line, so bash has read the
# whole file before it executes anything. Editing this script during a run
# is then harmless; without this, bash reads on from the old byte offset.
main() {

  cd "$(dirname "$0")"
  run="${1:?run name}"
  prompt="${2:?prompt file}"
  agent="${AGENT:-claude}"
  image="${IMAGE:-gardening-gen}"
  home="$(mktemp -d)"
  trap 'rm -rf "$home"' EXIT

  case "$agent" in
    claude)
      model="${MODEL:-claude-fable-5-2}"
      token="${CLAUDE_CODE_OAUTH_TOKEN:-$(cat .token 2>/dev/null || true)}"
      [ -n "$token" ] || { echo "no token: run 'claude setup-token' and save it in .token" >&2; exit 1; }
      auth=(-e CLAUDE_CODE_OAUTH_TOKEN="$token")
      command=(claude -p --model "$model" --dangerously-skip-permissions
               --output-format stream-json --verbose)
      version=(claude --version)
      ;;
    codex)
      model="${MODEL:-gpt-6.2-sol}"
      [ -s .codex-auth/auth.json ] || { echo "no codex login: see the top of this script" >&2; exit 1; }
      mkdir -p "$home/.codex" && cp .codex-auth/auth.json "$home/.codex/auth.json"
      auth=(-v "$home/.codex:/home/node/.codex")
      command=(codex exec --json --model "$model" --skip-git-repo-check
               --dangerously-bypass-approvals-and-sandbox --cd /work -)
      version=(codex --version)
      ;;
    *) echo "unknown AGENT: $agent" >&2; exit 1 ;;
  esac

  step="$(basename "$prompt" .md)"
  dir="runs/$run"
  mkdir -p "$dir/repo" "$dir/transcripts"
  [ -e "$dir/transcripts/$step.jsonl" ] && { echo "$dir/transcripts/$step.jsonl exists, refusing to overwrite" >&2; exit 1; }

  started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "run $run, step $step, $agent, model $model. Transcript: $dir/transcripts/$step.jsonl" >&2
  set +e
  docker run --rm -i \
    -v "$PWD/$dir/repo:/work" -w /work \
    "${auth[@]}" \
    "$image" "${command[@]}" \
    < "$prompt" | tee "$dir/transcripts/$step.jsonl" | ./progress.py "$model"
  status=${PIPESTATUS[0]}
  set -e

  # A refreshed login is kept, so the next step does not start from a stale one.
  if [ "$agent" = codex ] && ! cmp -s "$home/.codex/auth.json" .codex-auth/auth.json; then
    cp "$home/.codex/auth.json" .codex-auth/auth.json
  fi

  cat > "$dir/transcripts/$step.meta.json" <<META
{
  "run": "$run",
  "step": "$step",
  "prompt_sha256": "$(shasum -a 256 "$prompt" | cut -d' ' -f1)",
  "agent": "$agent",
  "model_requested": "$model",
  "image_id": "$(docker image inspect "$image" --format '{{.Id}}')",
  "cli_version": "$(docker run --rm "$image" "${version[@]}")",
  "started_utc": "$started",
  "finished_utc": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "exit_status": $status
}
META

  # One commit per step, made from outside so the agent's own git use does not matter.
  git -C "$dir/repo" init -q 2>/dev/null || true
  git -C "$dir/repo" add -A
  git -C "$dir/repo" -c user.name=harness -c user.email=harness@example.invalid \
    commit -q --allow-empty -m "step $step" || true

  echo "step $step finished with status $status: $dir"
  return $status
}

main "$@"; exit
