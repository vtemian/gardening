import argparse
import json
import os
import re
import subprocess
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

PACKAGE = Path(__file__).resolve().parent
ROW = re.compile(r"^(?P<path>[^:]+):(?P<line>\d+): (?P<text>.*)$")
COMMANDS = ("check", "survey", "baseline", "list")
UNKNOWN = 2

Counts = dict[str, int]
Baseline = dict[str, Counts]


@dataclass(frozen=True)
class Outcome:
    check: str
    rows: list[str]
    advice: str
    error: str


def parsed_arguments(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="python -m seedbed")
    parser.add_argument("command", nargs="?", default="check", choices=COMMANDS)
    parser.add_argument("--root", help="the project folder (default: the nearest pyproject.toml)")
    parser.add_argument("--roots", help="comma-separated folders to check, tests included")
    parser.add_argument("--source", help="comma-separated folders of production code")
    parser.add_argument("--only", help="comma-separated checks to run")
    parser.add_argument("--force", action="store_true", help="baseline: record again checks that are already recorded")
    parser.add_argument("--rows", action="store_true", help="survey: print every finding, not only the counts")

    return parser.parse_args(argv)


def exported(arguments: argparse.Namespace) -> None:
    named = {"ROOT": arguments.root, "ROOTS": arguments.roots, "SOURCE": arguments.source}
    given = {f"SEEDBED_{name}": value for name, value in named.items() if value is not None}
    os.environ.update(given)


def ran(check: str, root: Path) -> Outcome:
    paths = [str(PACKAGE.parent), os.environ.get("PYTHONPATH", "")]
    env = {**os.environ, "PYTHONPATH": os.pathsep.join(filter(None, paths)), "SEEDBED_JSON": "1"}
    done = subprocess.run(
        [sys.executable, "-P", "-m", f"seedbed.check_{check}"],
        check=False,
        capture_output=True,
        text=True,
        cwd=root,
        env=env,
    )
    if done.returncode != 0:
        lines = (done.stderr.strip() or done.stdout.strip() or f"exit {done.returncode}").splitlines()

        return Outcome(check, [], "", lines[-1])

    reply = json.loads(done.stdout)

    return Outcome(check, reply["rows"], reply["advice"], "")


def key_of(row: str) -> str:
    match = ROW.match(row)

    return f"{match['path']}::{match['text']}" if match else row


def counted(rows: list[str]) -> Counts:
    return dict(sorted(Counter(key_of(row) for row in rows).items()))


def read_baseline(path: Path) -> Baseline:
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}


def write_baseline(path: Path, baseline: Baseline) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(baseline, indent=1, sort_keys=True) + "\n", encoding="utf-8")


def new_rows(outcome: Outcome, allowed: Counts) -> list[str]:
    found = counted(outcome.rows)
    grown = {key for key, count in found.items() if count > allowed.get(key, 0)}

    return [row for row in outcome.rows if key_of(row) in grown]


def tightened(outcome: Outcome, allowed: Counts) -> Counts:
    found = counted(outcome.rows)

    return {key: min(count, found[key]) for key, count in allowed.items() if key in found}


def reported(outcome: Outcome, allowed: Counts) -> bool:
    if outcome.error:
        sys.stderr.write(f"{outcome.check}: could not run: {outcome.error}\n")

        return False

    fresh = new_rows(outcome, allowed)
    if not fresh:
        return True

    held = sum(allowed.values())
    sys.stderr.write("".join(f"{row}\n" for row in fresh))
    sys.stderr.write(f"{outcome.check}: {len(fresh)} new ({held} in the baseline): {outcome.advice}\n\n")

    return False


def run_all(checks: list[str], root: Path) -> list[Outcome]:
    if not checks:
        return []

    with ThreadPoolExecutor(max_workers=min(len(checks), 8)) as pool:
        return list(pool.map(lambda check: ran(check, root), checks))


def chosen(arguments: argparse.Namespace, fallback: list[str], known: dict[str, str]) -> list[str]:
    named = arguments.only.split(",") if arguments.only else fallback
    unknown = [name for name in named if name not in known]
    if unknown:
        raise SystemExit(f"seedbed: no such check: {', '.join(unknown)}")

    return named


def check_command(checks: list[str], root: Path, path: Path) -> int:
    if not checks:
        sys.stderr.write("seedbed: no check is enabled; list them under [tool.seedbed] checks\n")

        return UNKNOWN

    baseline = read_baseline(path)
    outcomes = run_all(checks, root)
    passed = [reported(outcome, baseline.get(outcome.check, {})) for outcome in outcomes]
    ran_well = [outcome for outcome in outcomes if not outcome.error]
    tighter = {
        **baseline,
        **{outcome.check: tightened(outcome, baseline.get(outcome.check, {})) for outcome in ran_well},
    }
    loose = {check: counts for check, counts in tighter.items() if counts} != {
        check: counts for check, counts in baseline.items() if counts
    }
    is_ci = bool(os.environ.get("CI"))

    if loose and is_ci:
        sys.stderr.write("seedbed: the baseline allows findings that are gone; run the checks locally and commit it\n")
    elif loose:
        write_baseline(path, tighter)
        sys.stdout.write(f"seedbed: findings were fixed, so {path.relative_to(root)} now allows fewer; commit it\n")

    if all(passed) and not (loose and is_ci):
        held = sum(sum(counts.values()) for counts in tighter.values())
        sys.stdout.write(f"seedbed: {len(checks)} checks, nothing new ({held} in the baseline)\n")

        return 0

    return 1


def survey_command(checks: list[str], root: Path, enabled: list[str], show_rows: bool) -> int:
    outcomes = run_all(checks, root)
    width = max(map(len, checks))

    for outcome in sorted(outcomes, key=lambda outcome: len(outcome.rows)):
        files = len({key_of(row).partition("::")[0] for row in outcome.rows})
        state = "on " if outcome.check in enabled else "off"
        detail = (
            f"could not run: {outcome.error}" if outcome.error else f"{len(outcome.rows):>6} findings in {files} files"
        )
        sys.stdout.write(f"{state}  {outcome.check:<{width}}  {detail}\n")

        if show_rows:
            sys.stdout.write("".join(f"       {row}\n" for row in outcome.rows))

    return 0


def baseline_command(checks: list[str], root: Path, path: Path, force: bool) -> int:
    baseline = read_baseline(path)
    wanted = [check for check in checks if force or check not in baseline]
    outcomes = run_all(wanted, root)
    failed = [outcome for outcome in outcomes if outcome.error]

    for outcome in failed:
        sys.stderr.write(f"{outcome.check}: could not run: {outcome.error}\n")

    recorded = {outcome.check: counted(outcome.rows) for outcome in outcomes if not outcome.error}
    write_baseline(path, {**baseline, **recorded})

    for check in checks:
        note = f"{sum(recorded[check].values())} recorded" if check in recorded else "already recorded, left as it is"
        sys.stdout.write(f"{check}: {note}\n")

    return 1 if failed else 0


def main(argv: list[str]) -> int:
    arguments = parsed_arguments(argv)
    exported(arguments)
    sys.path.insert(0, str(PACKAGE.parent))

    from seedbed import config, registry  # noqa: PLC0415 - the flags above choose the project the config reads

    root = config.ROOT
    enabled = [check for check in config.enabled() if check in registry.CHECKS]
    unknown = [check for check in config.enabled() if check not in registry.CHECKS]
    if unknown:
        sys.stderr.write(f"seedbed: [tool.seedbed] checks names no such check: {', '.join(unknown)}\n")

        return UNKNOWN

    if arguments.command == "list":
        sys.stdout.write("".join(f"{name}: {about}\n" for name, about in registry.CHECKS.items()))

        return 0

    if arguments.command == "survey":
        checks = chosen(arguments, list(registry.CHECKS), registry.CHECKS)

        return survey_command(checks, root, enabled, arguments.rows)

    checks = chosen(arguments, enabled, registry.CHECKS)
    if arguments.command == "baseline":
        return baseline_command(checks, root, config.baseline_path(), arguments.force)

    return check_command(checks, root, config.baseline_path())


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
