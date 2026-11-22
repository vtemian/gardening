#!/usr/bin/env python3
"""Read a Claude Code stream-json transcript on stdin and print one line per action."""
import json
import re
import sys
import time

WIDTH = 100
start = time.monotonic()
wanted = sys.argv[1] if len(sys.argv) > 1 else None
counts = {"tools": 0, "writes": 0, "commands": 0}
wrong_models = set()


def clock() -> str:
    seconds = int(time.monotonic() - start)
    return f"{seconds // 60:02d}:{seconds % 60:02d}"


def say(text: str) -> None:
    line = " ".join(str(text).split())
    if len(line) > WIDTH:
        line = line[: WIDTH - 1] + "…"
    print(f"[{clock()}] {line}", file=sys.stderr, flush=True)


def describe(name: str, args: dict) -> str:
    if name in ("Write", "Edit", "Read", "NotebookEdit"):
        return f"{name:<5} {args.get('file_path', '')}"
    if name == "Bash":
        command = args.get("command", "")
        heredocs = len(re.findall(r">\s*\S+\s*<<", command))
        lines = command.count("\n") + 1
        note = f"[{lines} lines, {heredocs} files by heredoc] " if heredocs else ""
        return f"$ {note}{command}"
    if name in ("Task", "Agent"):
        return f"agent: {args.get('description', '')}"
    return f"{name} {json.dumps(args, ensure_ascii=False)}"


def codex(kind: str, event: dict) -> None:
    item = event.get("item", {})
    what = item.get("type")
    if kind == "thread.started":
        say(f"session started (codex), model {wanted}")
    elif kind == "item.started" and what == "command_execution":
        counts["tools"] += 1
        counts["commands"] += 1
        say(describe("Bash", {"command": item.get("command", "")}))
    elif kind == "item.completed" and what == "file_change":
        for change in item.get("changes", []):
            counts["writes"] += 1
            say(f"{change.get('kind', 'change'):<6} {change.get('path', '')}")
    elif kind == "item.completed" and what == "agent_message":
        say(f"· {item.get('text', '')}")
    elif kind == "item.completed" and what == "command_execution" and item.get("exit_code"):
        say(f"  exit {item.get('exit_code')}")
    elif kind == "turn.completed":
        usage = event.get("usage", {})
        say(
            f"done: {counts['writes']} file changes, {counts['commands']} commands, "
            f"{usage.get('input_tokens', '?')} input and {usage.get('output_tokens', '?')} output tokens"
        )
    elif kind == "error":
        say(f"error: {event.get('message')}")
    elif kind == "turn.failed":
        say(f"FAILED: {event.get('error')}")


for raw in sys.stdin:
    try:
        event = json.loads(raw)
    except ValueError:
        say(raw)
        continue
    kind = event.get("type")
    if kind in ("thread.started", "item.started", "item.completed", "turn.completed", "turn.failed", "error"):
        codex(kind, event)
        continue
    if kind == "system" and event.get("subtype") == "init":
        say(f"session started, model {event.get('model')}, {len(event.get('mcp_servers', []))} MCP servers")
    elif kind == "assistant":
        message = event.get("message", {})
        model = message.get("model")
        if wanted and model and model != wanted and model not in wrong_models:
            wrong_models.add(model)
            say(f"WARNING: answer came from {model}, not {wanted}")
        for block in message.get("content", []):
            if block.get("type") == "text" and block.get("text", "").strip():
                say(f"· {block['text']}")
            elif block.get("type") == "tool_use":
                name = block.get("name", "?")
                counts["tools"] += 1
                counts["writes"] += name in ("Write", "Edit")
                counts["commands"] += name == "Bash"
                say(describe(name, block.get("input", {})))
    elif kind == "result":
        cost = event.get("total_cost_usd")
        say(
            f"{'FAILED' if event.get('is_error') else 'done'}: {event.get('subtype')}, {event.get('num_turns')} turns, "
            f"{counts['writes']} file writes, {counts['commands']} commands"
            + (f", ${cost:.2f} at API prices" if isinstance(cost, (int, float)) else "")
        )
