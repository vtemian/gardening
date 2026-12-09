import ast
import sys
from collections.abc import Callable, Iterator
from pathlib import Path

from seedbed import config, findings
from seedbed.check_names import union_members
from seedbed.findings import Finding
from seedbed.scan import ROOT, SOURCE

CHECK = "no_coercion"
MODULE = "<module>"
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
UNTYPED = frozenset({"object", "Any"})
NUMBERS = frozenset({"int", "float"})
CONVERTERS = frozenset({"str", "int", "float"})
REFUSALS = frozenset({"ValueError", "TypeError"})
EMPTY_DISPLAYS = (ast.List, ast.Tuple, ast.Set)
FIX = "parse the value once where it enters and take the typed result"
UNTYPED_PARAMETER = "parameter {name} is annotated object or Any, so the function works out its type; " + FIX
GUARDED_NUMBER = "int() or float() under except ValueError/TypeError converts with a fallback; " + FIX
NARROW_OR_EMPTY = "isinstance(...) picks between the value and an empty fallback; " + FIX
CONVERT_OR_CONSTANT = "str(), int() or float() of `x or <constant>` converts with a default; " + FIX
KEYED_CONVERSION = (
    'str(), int() or float() of a keyed read (`x["key"]`, `x.get("key")`) works out the type of a value nobody '
    "parsed; " + FIX
)
ENVIRON = "environ"

ALLOWED = config.reasons(CHECK, "allowed")


def scoped(node: ast.AST, owner: str = MODULE) -> Iterator[tuple[str, ast.AST]]:
    inner = node.name if isinstance(node, FUNCTIONS) else owner
    yield inner, node

    for child in ast.iter_child_nodes(node):
        yield from scoped(child, inner)


def is_untyped(annotation: ast.expr | None) -> bool:
    members = union_members(annotation) if annotation is not None else []
    names = {member.id for member in members if isinstance(member, ast.Name)}
    attrs = {member.attr for member in members if isinstance(member, ast.Attribute)}

    return bool((names | attrs) & UNTYPED)


def parameter_findings(node: ast.AST) -> list[Finding]:
    if not isinstance(node, FUNCTIONS):
        return []

    named = [*node.args.posonlyargs, *node.args.args, *node.args.kwonlyargs]

    return [(arg.lineno, UNTYPED_PARAMETER.format(name=arg.arg)) for arg in named if is_untyped(arg.annotation)]


def called_names(node: ast.AST) -> set[str]:
    calls = (inner for inner in ast.walk(node) if isinstance(inner, ast.Call))

    return {call.func.id for call in calls if isinstance(call.func, ast.Name)}


def guarded_number_findings(node: ast.AST) -> list[Finding]:
    if not isinstance(node, ast.Try):
        return []

    converted = {name for statement in node.body for name in called_names(statement)} & NUMBERS
    kinds = [handler.type for handler in node.handlers if handler.type is not None]
    refused = {name.id for kind in kinds for name in ast.walk(kind) if isinstance(name, ast.Name)} & REFUSALS

    return [(node.lineno, GUARDED_NUMBER)] if converted and refused else []


def is_empty(node: ast.expr) -> bool:
    if isinstance(node, ast.Constant):
        return not node.value

    if isinstance(node, EMPTY_DISPLAYS):
        return not node.elts

    return isinstance(node, ast.Dict) and not node.keys


def fallback_of(node: ast.IfExp) -> ast.expr | None:
    test = node.test
    negated = isinstance(test, ast.UnaryOp) and isinstance(test.op, ast.Not)
    asked = test.operand if isinstance(test, ast.UnaryOp) else test

    if "isinstance" not in called_names(asked):
        return None

    return node.body if negated else node.orelse


def narrowing_findings(node: ast.AST) -> list[Finding]:
    if not isinstance(node, ast.IfExp):
        return []

    fallback = fallback_of(node)

    return [(node.lineno, NARROW_OR_EMPTY)] if fallback is not None and is_empty(fallback) else []


def or_default(node: ast.Call) -> ast.expr | None:
    argument = node.args[0] if len(node.args) == 1 else None

    if not isinstance(argument, ast.BoolOp) or not isinstance(argument.op, ast.Or):
        return None

    return argument.values[-1]


def defaulted_conversion_findings(node: ast.AST) -> list[Finding]:
    if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Name):
        return []

    defaulted = node.func.id in CONVERTERS and isinstance(or_default(node), ast.Constant)

    return [(node.lineno, CONVERT_OR_CONSTANT)] if defaulted else []


def is_text(node: ast.expr) -> bool:
    return isinstance(node, ast.Constant) and isinstance(node.value, str)


def keyed_source(node: ast.expr) -> ast.expr | None:
    if isinstance(node, ast.Subscript):
        return node.value if is_text(node.slice) else None

    if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Attribute):
        return None

    keyed = node.func.attr == "get" and bool(node.args) and is_text(node.args[0])

    return node.func.value if keyed else None


def converted(node: ast.Call) -> ast.expr | None:
    converts = isinstance(node.func, ast.Name) and node.func.id in CONVERTERS

    return node.args[0] if converts and node.args else None


def keyed_conversion_findings(node: ast.AST) -> list[Finding]:
    if not isinstance(node, ast.Call):
        return []

    argument = converted(node)
    source = keyed_source(argument) if argument is not None else None
    unparsed = source is not None and ast.unparse(source).rpartition(".")[2] != ENVIRON

    return [(node.lineno, KEYED_CONVERSION)] if unparsed else []


FINDERS: tuple[Callable[[ast.AST], list[Finding]], ...] = (
    parameter_findings,
    guarded_number_findings,
    narrowing_findings,
    defaulted_conversion_findings,
    keyed_conversion_findings,
)


def owned_findings(path: Path) -> list[tuple[str, Finding]]:
    tree = ast.parse(path.read_text(), filename=str(path))

    return [(owner, finding) for owner, node in scoped(tree) for finder in FINDERS for finding in finder(node)]


def findings_in(path: Path) -> list[Finding]:
    return sorted(finding for owner, finding in owned_findings(path) if findings.key_for(path, owner) not in ALLOWED)


def still_coerces(root: Path, key: str) -> bool:
    relative, _, name = key.partition("::")
    path = root / relative

    return path.is_file() and name in {owner for owner, _finding in owned_findings(path)}


def stale(entries: dict[str, str], root: Path = ROOT) -> list[str]:
    gone = [key for key in entries if not still_coerces(root, key)]

    return [f"{key.partition('::')[0]}:0: allowed entry {key} no longer coerces; delete it" for key in gone]


def main(argv: list[str]) -> int:
    return findings.main(
        CHECK,
        findings_in,
        argv,
        advice="a function states the type it takes; unknown data is parsed once where it enters",
        scope=SOURCE,
        stale=lambda: stale(ALLOWED),
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
