import io
import re
import sys
import tokenize
from pathlib import Path

from seedbed import findings
from seedbed.findings import Finding

CODE = r"[A-Z]+[0-9]+"
NOQA = re.compile(r"#\s*noqa\b(?P<rest>.*)", re.IGNORECASE)
NOQA_CODES = re.compile(rf"\s*:\s*{CODE}(\s*,\s*{CODE})*(?P<after>.*)")
TYPE_IGNORE = re.compile(r"#\s*type:\s*ignore\b(?P<rest>.*)")
TYPE_IGNORE_CODES = re.compile(r"\[[a-z0-9-]+(\s*,\s*[a-z0-9-]+)*\](?P<after>.*)")
PYLINT = re.compile(r"#\s*pylint:\s*disable(?:-next)?\b(?P<rest>.*)")
PYLINT_RULES = re.compile(r"\s*=\s*[\w-]+(\s*,\s*[\w-]+)*(?P<after>.*)")
PYRIGHT = re.compile(r"#\s*pyright:\s*ignore\b(?P<rest>.*)")
PYRIGHT_RULES = re.compile(r"\[\w+(\s*,\s*\w+)*\](?P<after>.*)")
RUFF_FILE = re.compile(r"#\s*ruff:\s*noqa\b(?P<rest>.*)")
REASON = re.compile(r" -{1,2} \S")
SECOND_COMMENT = re.compile(r"\s+# \S")
EXPIRES = re.compile(r"\bexpires\b", re.IGNORECASE)


def has_reason(after: str) -> bool:
    return REASON.match(after) is not None


def noqa_message(text: str) -> str | None:
    match = NOQA.search(text)

    if match is None:
        return None

    if EXPIRES.search(text):
        return "noqa carries an expiry; delete the expiry"

    codes = NOQA_CODES.match(match.group("rest"))

    if codes is None:
        return "bare noqa has no codes; name the rule"

    return None if has_reason(codes.group("after")) else "noqa has no reason; end it with ' - <reason>'"


def type_ignore_message(text: str) -> str | None:
    match = TYPE_IGNORE.search(text)

    if match is None:
        return None

    codes = TYPE_IGNORE_CODES.match(match.group("rest"))

    if codes is None:
        return "bare type: ignore has no code; name the error code"

    if SECOND_COMMENT.match(codes.group("after")):
        return None

    return "type: ignore has no reason mypy accepts; write `# type: ignore[code]  # <reason>`"


def pylint_message(text: str) -> str | None:
    match = PYLINT.search(text)

    if match is None:
        return None

    rules = PYLINT_RULES.match(match.group("rest"))

    if rules is None:
        return "bare pylint: disable has no rule; name the rule"

    return None if has_reason(rules.group("after")) else "pylint: disable has no reason; end it with ' - <reason>'"


def pyright_message(text: str) -> str | None:
    match = PYRIGHT.search(text)

    if match is None:
        return None

    rules = PYRIGHT_RULES.match(match.group("rest"))

    if rules is None:
        return "bare pyright: ignore has no rule; name the rule"

    return None if has_reason(rules.group("after")) else "pyright: ignore has no reason; end it with ' - <reason>'"


def ruff_file_message(text: str) -> str | None:
    match = RUFF_FILE.search(text)

    if match is None:
        return None

    codes = NOQA_CODES.match(match.group("rest"))

    if codes is None:
        return "bare file-level ruff: noqa has no codes; name the rule"

    if has_reason(codes.group("after")):
        return None

    return "file-level ruff: noqa has no reason; end it with ' - <reason>'"


MESSAGES = (noqa_message, type_ignore_message, pylint_message, pyright_message, ruff_file_message)


def findings_in(path: Path) -> list[Finding]:
    source = path.read_text()
    tokens = tokenize.generate_tokens(io.StringIO(source).readline)
    comments = [(token.start[0], token.string) for token in tokens if token.type == tokenize.COMMENT]
    messages = [
        (line, next((message for check in MESSAGES if (message := check(text))), None)) for line, text in comments
    ]

    return [(line, message) for line, message in messages if message]


def main(argv: list[str]) -> int:
    return findings.main("noqa", findings_in, argv, advice="give every directive its codes and ' - <reason>'")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
