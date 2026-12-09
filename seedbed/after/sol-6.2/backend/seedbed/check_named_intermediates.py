import ast
import sys
from pathlib import Path

from seedbed import findings
from seedbed.findings import Finding

MUTATORS = frozenset(
    {
        "append",
        "extend",
        "insert",
        "pop",
        "popitem",
        "remove",
        "clear",
        "update",
        "setdefault",
        "sort",
        "reverse",
        "__setitem__",
        "__delitem__",
    }
)
OPERATOR_DUNDERS = frozenset(
    {"__getitem__", "__setitem__", "__delitem__", "__getattr__", "__setattr__", "__delattr__", "__contains__"}
)
READ_THROUGH = "an `or` fallback is read through in one expression; name it first (found = record.get('key') or {})"
MUTATING_LAMBDA = "a lambda mutates its argument; write a named function that returns the new value"
DUNDER_CALL = "an item or attribute dunder is called by name; use the operator in a named function"


def receiver_of(node: ast.AST) -> ast.AST | None:
    if isinstance(node, (ast.Attribute, ast.Subscript)):
        return node.value

    if isinstance(node, ast.Call):
        return node.func

    return None


def called_attr(node: ast.AST) -> str | None:
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
        return node.func.attr

    return None


def findings_for(node: ast.expr) -> list[Finding]:
    receiver = receiver_of(node)
    found: list[Finding] = []

    if isinstance(receiver, ast.BoolOp) and isinstance(receiver.op, ast.Or):
        found.append((node.lineno, READ_THROUGH))

    if isinstance(node, ast.Lambda) and called_attr(node.body) in MUTATORS:
        found.append((node.lineno, MUTATING_LAMBDA))

    if called_attr(node) in OPERATOR_DUNDERS:
        found.append((node.lineno, DUNDER_CALL))

    return found


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    expressions = (node for node in ast.walk(tree) if isinstance(node, ast.expr))

    return [finding for node in expressions for finding in findings_for(node)]


def main(argv: list[str]) -> int:
    return findings.main(
        "named_intermediates",
        findings_in,
        argv,
        advice="split the expression into named temporaries; a callback that changes state is a named function",
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
