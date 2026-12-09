import ast
import re
import sys
from fnmatch import fnmatch
from pathlib import Path

from seedbed import config, findings
from seedbed.findings import Finding
from seedbed.scan import SOURCE

NAME = "sql_text"
OWNERS = config.words(NAME, "owners", ("**/migrations/**",))
HOLE = "\ufffc"
COLUMN = rf'[\w."{HOLE}]+(?:\([^)]*\))?'
COLUMNS = rf"(?:\*|\d+|{COLUMN}(?:\s*,\s*{COLUMN})*)"
OBJECTS = "TABLE|INDEX|SCHEMA|DATABASE|TYPE|EXTENSION|VIEW|SEQUENCE|FUNCTION|TRIGGER|ROLE"
SHAPES = (
    rf"SELECT\s+{COLUMNS}\s+FROM\b",
    rf"SELECT\s+(?:(?:\*|\d+)(?:\s|$)|{HOLE}\s*(?:$|;|WHERE\b|ORDER\b|LIMIT\b))",
    r"INSERT\s+INTO\b",
    r"UPDATE\s+\S+\s+SET\b",
    r"DELETE\s+FROM\b",
    rf"(?:CREATE|ALTER|DROP)\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:{OBJECTS})\b",
    r"TRUNCATE\s+TABLE\b",
)
SQL = re.compile(r"^\s*(?:" + "|".join(SHAPES) + ")", re.IGNORECASE)


def text_of(node: ast.AST) -> str | None:
    if isinstance(node, ast.JoinedStr):
        return "".join(str(part.value) if isinstance(part, ast.Constant) else HOLE for part in node.values)

    if not isinstance(node, ast.Constant):
        return None

    if isinstance(node.value, bytes):
        return node.value.decode("utf-8", "replace")

    return node.value if isinstance(node.value, str) else None


def is_owner(path: Path) -> bool:
    shown = findings.shown(path)

    return any(fnmatch(shown, owner) for owner in OWNERS)


def findings_in(path: Path) -> list[Finding]:
    if is_owner(path):
        return []

    tree = ast.parse(path.read_text(), filename=str(path))
    texts = [(getattr(node, "lineno", 0), text_of(node)) for node in ast.walk(tree)]
    strings = [(line, text) for line, text in texts if text is not None]

    return sorted({(line, f"SQL text {text.strip()[:40]!r}") for line, text in strings if SQL.match(text)})


def main(argv: list[str]) -> int:
    return findings.main(
        NAME,
        findings_in,
        argv,
        advice=f"SQL text lives only in {', '.join(OWNERS)}; use the models, or add the module to owners",
        scope=SOURCE,
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
