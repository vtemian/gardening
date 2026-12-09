import ast
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.findings import Finding

NAME = "private_names"
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
OWNERS = frozenset({"self", "cls"})
ALLOWED = frozenset(config.words(NAME, "allowed", ("_",)))
ADVICE = "drop the leading underscore; what a module offers is what others import, not how a name is spelled"


def bound_names(node: ast.AST) -> list[str]:
    if isinstance(node, FUNCTIONS):
        return [node.name]

    if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
        return [node.id]

    if isinstance(node, ast.Attribute) and isinstance(node.ctx, ast.Store):
        return [node.attr] if isinstance(node.value, ast.Name) and node.value.id in OWNERS else []

    if isinstance(node, ast.ExceptHandler | ast.MatchAs | ast.MatchStar):
        return [node.name] if node.name else []

    return []


def is_private(name: str) -> bool:
    is_dunder = name.startswith("__") and name.endswith("__")

    return name.startswith("_") and name not in ALLOWED and not is_dunder


def kind_of(node: ast.AST) -> str:
    return "function" if isinstance(node, FUNCTIONS) else "name"


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    bound = [(getattr(node, "lineno", 0), kind_of(node), name) for node in ast.walk(tree) for name in bound_names(node)]
    first: dict[str, Finding] = {}

    for line, kind, name in sorted(bound):
        first.setdefault(name, (line, f"{kind} {name} starts with an underscore"))

    return sorted(found for name, found in first.items() if is_private(name))


def main(argv: list[str]) -> int:
    return findings.main(NAME, findings_in, argv, advice=ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
