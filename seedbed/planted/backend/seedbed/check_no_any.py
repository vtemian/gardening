import ast
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import TypeGuard

from seedbed import config, findings
from seedbed.findings import Finding
from seedbed.scan import ROOT, SOURCE

CHECK = "no_any"
MODULE = "<module>"
OWNERS = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)
NAME = "Any"
MESSAGE = (
    "Any switches the type checker off for this value; name the record (a dataclass or a model) "
    "or write `object` for data that is only passed through"
)
ALLOWED = config.reasons(CHECK, "allowed")


def scoped(node: ast.AST, owner: str = MODULE) -> Iterator[tuple[str, ast.AST]]:
    inner = node.name if isinstance(node, OWNERS) else owner
    yield inner, node

    for child in ast.iter_child_nodes(node):
        yield from scoped(child, inner)


def is_any(node: ast.AST) -> bool:
    if isinstance(node, ast.Name):
        return node.id == NAME

    if isinstance(node, ast.alias):
        return node.name == NAME and node.asname not in {None, NAME}

    return isinstance(node, ast.Attribute) and node.attr == NAME


def is_quoted_any(node: ast.AST) -> TypeGuard[ast.Constant]:
    if not isinstance(node, ast.Constant) or not isinstance(node.value, str):
        return False

    try:
        tree = ast.parse(node.value, mode="eval")
    except SyntaxError:
        return False

    return any(is_any(inner) for inner in ast.walk(tree))


def any_lines(node: ast.AST) -> list[int]:
    direct = [node.lineno] if is_any(node) else []
    quoted = [node.lineno] if is_quoted_any(node) else []

    return direct + quoted


def owned_findings(path: Path) -> list[tuple[str, Finding]]:
    tree = ast.parse(path.read_text(), filename=str(path))

    return sorted((owner, (line, MESSAGE)) for owner, node in scoped(tree) for line in any_lines(node))


def findings_in(path: Path) -> list[Finding]:
    return sorted(finding for owner, finding in owned_findings(path) if findings.key_for(path, owner) not in ALLOWED)


def still_uses(root: Path, key: str) -> bool:
    relative, _, name = key.partition("::")
    path = root / relative

    return path.is_file() and name in {owner for owner, _finding in owned_findings(path)}


def stale(entries: dict[str, str], root: Path = ROOT) -> list[str]:
    gone = [key for key in entries if not still_uses(root, key)]

    return [f"{key.partition('::')[0]}:0: allowed entry {key} no longer uses Any; delete it" for key in gone]


def main(argv: list[str]) -> int:
    return findings.main(
        CHECK,
        findings_in,
        argv,
        advice="a record is a dataclass or a model; data that is only passed through is dict[str, object]",
        scope=SOURCE,
        stale=lambda: stale(ALLOWED),
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
