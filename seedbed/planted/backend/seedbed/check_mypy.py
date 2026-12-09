import re
import sys

from seedbed import config, findings, scan, tools

NAME = "mypy"
ERROR = re.compile(r"^(?P<path>[^:]+):(?P<line>\d+): error: (?P<text>.*)$")
FLAGS = ["--no-error-summary", "--no-pretty", "--no-color-output", "--show-error-codes", "--hide-error-context"]
ADVICE = "fix the type error; `# type: ignore[code]  # reason` is for a library's fault, and `cast()` is not a fix"


def main(argv: list[str]) -> int:
    if not tools.is_installed("mypy"):
        return tools.refused(NAME, "mypy")

    strict = ["--strict"] if config.option(NAME, "strict", True) else []
    targets = argv or [scan.relative(folder) for folder in scan.dirs_for(NAME, scan.SOURCE)]
    done = tools.output_of("mypy", [*FLAGS, *strict, *targets])
    matches = [match for line in done.stdout.splitlines() if (match := ERROR.match(line))]
    if done.returncode not in (0, 1) or (done.returncode == 1 and not matches):
        sys.stderr.write(f"{NAME}: mypy failed: {(done.stderr or done.stdout).strip().splitlines()[-1]}\n")

        return tools.MISSING

    return findings.report(NAME, [f"{match['path']}:{match['line']}: {match['text']}" for match in matches], ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
