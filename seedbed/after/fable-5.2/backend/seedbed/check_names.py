import ast
import re
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.findings import Finding

NAME = "names"
GENERIC_SUFFIXES = config.words(
    NAME, "generic_suffixes", ("Manager", "Service", "Helper", "Utils", "Handler", "Processor", "Data")
)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
OPTIONAL_FORMS = frozenset({"Optional", "Union"})
GETTERS = config.words(NAME, "getters", ("get_", "fetch_"))
FINDERS = config.words(NAME, "finders", ("find_",))
GOOD_NAMES = frozenset(config.words(NAME, "good_names", ("_",)))
NOT_SNAKE = re.compile(r"^[A-Z][A-Za-z0-9_]*$")
WELDED_PREFIX = re.compile(r"^[a-z0-9]_")
WELDED_SUFFIX = re.compile(r"_[a-z0-9]$")
OWNERS = frozenset({"self", "cls"})


def is_none(node: ast.expr) -> bool:
    return isinstance(node, ast.Constant) and node.value is None


def form_name(node: ast.expr) -> str:
    if isinstance(node, ast.Name):
        return node.id

    return node.attr if isinstance(node, ast.Attribute) else ""


def union_members(node: ast.expr) -> list[ast.expr]:
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.BitOr):
        return [*union_members(node.left), *union_members(node.right)]

    return [node]


def parsed(text: str) -> ast.expr | None:
    try:
        return ast.parse(text, mode="eval").body
    except SyntaxError:
        return None


def subscript_optional(node: ast.Subscript) -> bool:
    name = form_name(node.value)

    if name == "Optional":
        return True

    members = node.slice.elts if isinstance(node.slice, ast.Tuple) else [node.slice]

    return name == "Union" and any(is_none(member) for member in members)


def is_optional(annotation: ast.expr) -> bool:
    if isinstance(annotation, ast.Constant) and isinstance(annotation.value, str):
        inner = parsed(annotation.value)

        return inner is not None and is_optional(inner)

    if isinstance(annotation, ast.Subscript):
        return subscript_optional(annotation)

    members = union_members(annotation)

    return len(members) > 1 and any(is_none(member) for member in members)


def prefixed(name: str, prefixes: tuple[str, ...]) -> bool:
    return name.lstrip("_").startswith(prefixes)


def function_finding(node: ast.FunctionDef | ast.AsyncFunctionDef) -> list[Finding]:
    if node.returns is None:
        return []

    optional = is_optional(node.returns)

    if prefixed(node.name, GETTERS) and optional:
        return [(node.lineno, f"{node.name} may return None; name it find_* or raise")]

    if prefixed(node.name, FINDERS) and not optional:
        return [(node.lineno, f"{node.name} never returns None; name it get_* or return | None")]

    return []


def class_finding(node: ast.ClassDef) -> list[Finding]:
    if not node.name.endswith(GENERIC_SUFFIXES):
        return []

    return [(node.lineno, f"generic class name {node.name}; name what it is")]


def arguments_of(node: ast.FunctionDef | ast.AsyncFunctionDef | ast.Lambda) -> list[ast.arg]:
    held = node.args
    every = [*held.posonlyargs, *held.args, *held.kwonlyargs, held.vararg, held.kwarg]

    return [arg for arg in every if arg is not None]


def bound_names(node: ast.AST) -> list[str]:
    if isinstance(node, FUNCTIONS):
        return [node.name, *(arg.arg for arg in arguments_of(node))]

    if isinstance(node, ast.Lambda):
        return [arg.arg for arg in arguments_of(node)]

    if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
        return [node.id]

    if isinstance(node, ast.Attribute) and isinstance(node.ctx, ast.Store):
        return [node.attr] if isinstance(node.value, ast.Name) and node.value.id in OWNERS else []

    if isinstance(node, ast.ExceptHandler | ast.MatchAs | ast.MatchStar):
        return [node.name] if node.name else []

    return []


def shape_fault(name: str) -> str | None:
    bare = name.strip("_")
    is_dunder = name.startswith("__") and name.endswith("__")
    if name in GOOD_NAMES or is_dunder or not bare:
        return None

    if NOT_SNAKE.match(bare):
        return None

    if len(bare) == 1:
        return f"name {name} is a single letter; say what it holds"

    if WELDED_PREFIX.match(bare) or WELDED_SUFFIX.search(bare):
        return f"name {name} welds a single letter or digit onto a word; spell it out"

    return None


def shape_findings(tree: ast.AST) -> list[Finding]:
    bound = [(getattr(node, "lineno", 0), name) for node in ast.walk(tree) for name in bound_names(node)]
    first: dict[str, int] = {}

    for line, name in sorted(bound):
        first.setdefault(name, line)

    faults = [(line, shape_fault(name)) for name, line in first.items()]

    return [(line, fault) for line, fault in faults if fault is not None]


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    found = shape_findings(tree)

    for node in ast.walk(tree):
        found.extend(function_finding(node) if isinstance(node, FUNCTIONS) else [])
        found.extend(class_finding(node) if isinstance(node, ast.ClassDef) else [])

    return sorted(found)


def main(argv: list[str]) -> int:
    return findings.main(NAME, findings_in, argv, advice="name the thing for what it returns or is")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
