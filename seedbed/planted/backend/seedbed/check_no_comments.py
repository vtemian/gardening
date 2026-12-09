import io
import re
import sys
import tokenize
from pathlib import Path

from seedbed import findings
from seedbed.findings import Finding

CODE = r"[A-Z]+[0-9]+"
TRAILING_DIRECTIVES = (
    re.compile(rf"# noqa: {CODE}(, {CODE})* - [^#\s][^#]*"),
    re.compile(r"# type: ignore\[[a-z0-9-]+(, ?[a-z0-9-]+)*\] +# [^#\s][^#]*"),
)
ANYWHERE_DIRECTIVES = (
    re.compile(rf"# ruff: (noqa(: {CODE}(, {CODE})*)?|isort: skip_file)( - [^#\s][^#]*)?"),
    re.compile(r"# pragma: no (cover|branch)"),
)


def is_allowed(text: str, line: int, before: str) -> bool:
    if line == 1 and not before and text.startswith("#!"):
        return True

    if any(directive.fullmatch(text) for directive in ANYWHERE_DIRECTIVES):
        return True

    return bool(before) and any(directive.fullmatch(text) for directive in TRAILING_DIRECTIVES)


def finding_for(token: tokenize.TokenInfo, lines: list[str]) -> Finding | None:
    line, col = token.start
    before = lines[line - 1][:col].strip()
    text = token.string.rstrip()

    return None if is_allowed(text, line, before) else (line, f"comment: {text}")


def findings_in(path: Path) -> list[Finding]:
    source = path.read_text(encoding="utf-8")
    lines = source.splitlines()
    tokens = [
        token for token in tokenize.generate_tokens(io.StringIO(source).readline) if token.type == tokenize.COMMENT
    ]

    return [found for token in tokens if (found := finding_for(token, lines)) is not None]


def main(argv: list[str]) -> int:
    return findings.main(
        "no_comments",
        findings_in,
        argv,
        advice="delete the comment, or say it in a name, a type, a test or a lint rule",
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
