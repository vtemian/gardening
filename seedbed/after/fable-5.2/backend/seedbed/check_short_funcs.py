import ast
import sys
from dataclasses import dataclass
from pathlib import Path

from seedbed import config, findings, scan
from seedbed.scan import ROOT, python_files

NAME = "short_funcs"
MIN_STATEMENTS = config.option(NAME, "min_statements", 3)
ADVICE = "inline a helper this small where it is called, or list it in kept with what forces it to exist"

KEPT_BY_DECORATOR = frozenset(
    {
        "property",
        "cached_property",
        "abstractmethod",
        "cache",
        "lru_cache",
        "singledispatch",
        "register",
        "fixture",
        "overload",
        *config.words(NAME, "kept_decorators", ()),
    }
)

FUNCS = (ast.FunctionDef, ast.AsyncFunctionDef)
BRANCHING = (ast.For, ast.AsyncFor, ast.While, ast.If, ast.Try, ast.With, ast.AsyncWith, ast.Match)

KEPT = config.reasons(NAME, "kept")

Call = tuple[Path, int]
Calls = dict[str, list[Call]]


@dataclass(frozen=True)
class Usage:
    calls: Calls
    values: set[str]
    arms: set[Call]
    exported: frozenset[str]


def is_docstring(stmt: ast.stmt) -> bool:
    return isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant) and isinstance(stmt.value.value, str)


def statement_count(body: list[ast.stmt]) -> int:
    return sum(1 for stmt in body if not is_docstring(stmt))


def is_not_implemented(stmt: ast.stmt) -> bool:
    if not (isinstance(stmt, ast.Raise) and isinstance(stmt.exc, ast.Call)):
        return False

    func = stmt.exc.func
    return isinstance(func, ast.Name) and func.id == "NotImplementedError"


def is_stub(body: list[ast.stmt]) -> bool:
    stmts = [stmt for stmt in body if not is_docstring(stmt)]
    if len(stmts) != 1:
        return not stmts

    stmt = stmts[0]
    return (
        isinstance(stmt, ast.Pass)
        or (isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant) and stmt.value.value is ...)
        or is_not_implemented(stmt)
    )


def has_decorator(node: ast.FunctionDef | ast.AsyncFunctionDef) -> bool:
    targets = [decorator.func if isinstance(decorator, ast.Call) else decorator for decorator in node.decorator_list]
    names = [
        target.id if isinstance(target, ast.Name) else target.attr if isinstance(target, ast.Attribute) else ""
        for target in targets
    ]

    return any(name in KEPT_BY_DECORATOR for name in names)


def child_functions(
    tree: ast.AST, kinds: tuple[type[ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef], ...]
) -> set[int]:
    parents = [node for node in ast.walk(tree) if isinstance(node, kinds)]
    children = [child for parent in parents for child in parent.body if isinstance(child, FUNCS)]

    return {id(child) for child in children}


def calls_by_name(trees: dict[Path, ast.Module]) -> Calls:
    calls = [
        (node.func.id, path, node.lineno)
        for path, tree in trees.items()
        for node in ast.walk(tree)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
    ]
    out: Calls = {}

    for name, path, line in calls:
        out.setdefault(name, []).append((path, line))

    return out


def value_names(trees: dict[Path, ast.Module]) -> set[str]:
    found: set[str] = set()

    for tree in trees.values():
        callees = {id(node.func) for node in ast.walk(tree) if isinstance(node, ast.Call)}
        found |= {
            node.id
            for node in ast.walk(tree)
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load) and id(node) not in callees
        }
        imports = [node for node in ast.walk(tree) if isinstance(node, ast.Import | ast.ImportFrom)]
        imported = {alias.asname or alias.name.split(".", maxsplit=1)[0] for node in imports for alias in node.names}
        found |= {
            node.attr
            for node in ast.walk(tree)
            if isinstance(node, ast.Attribute)
            and isinstance(node.ctx, ast.Load)
            and isinstance(node.value, ast.Name)
            and node.value.id in imported
        }

    return found


def match_arm_calls(trees: dict[Path, ast.Module]) -> set[Call]:
    cases = [
        (path, case) for path, tree in trees.items() for case in ast.walk(tree) if isinstance(case, ast.match_case)
    ]
    nodes = [(path, child) for path, case in cases for stmt in case.body for child in ast.walk(stmt)]

    return {(path, child.lineno) for path, child in nodes if isinstance(child, ast.Call)}


def is_exempt(node: ast.FunctionDef | ast.AsyncFunctionDef, *, is_method: bool) -> bool:
    if is_stub(node.body):
        return True

    if has_decorator(node):
        return True

    if node.name.startswith("__") and node.name.endswith("__"):
        return True

    return is_method


def is_too_short(
    node: ast.FunctionDef | ast.AsyncFunctionDef,
    *,
    is_method: bool,
    is_nested: bool,
    exported: frozenset[str],
) -> bool:
    if is_exempt(node, is_method=is_method):
        return False

    if statement_count(node.body) >= MIN_STATEMENTS or any(isinstance(stmt, BRANCHING) for stmt in node.body):
        return False

    if is_nested:
        return True

    return node.name not in exported


def inline_site(
    node: ast.FunctionDef | ast.AsyncFunctionDef,
    calls: Calls,
    values: set[str],
    arms: set[Call],
) -> Call | None:
    if node.name in values:
        return None

    sites = calls.get(node.name, [])
    if len(sites) != 1 or sites[0] in arms:
        return None

    return sites[0]


def display(path: Path) -> str:
    return scan.relative(path)


def violation_for(
    node: ast.FunctionDef | ast.AsyncFunctionDef,
    relative: str,
    *,
    methods: set[int],
    nested: set[int],
    usage: Usage,
) -> str | None:
    too_short = is_too_short(node, is_method=id(node) in methods, is_nested=id(node) in nested, exported=usage.exported)
    if not too_short or f"{relative}::{node.name}" in KEPT:
        return None

    site = inline_site(node, usage.calls, usage.values, usage.arms)
    if site is None:
        return None

    kind = "nested" if id(node) in nested else "private"

    return (
        f"{relative}:{node.lineno}: {kind} {node.name!r} has {statement_count(node.body)} statement(s) "
        f"(need >= {MIN_STATEMENTS}); inline it at its one call in {display(site[0])}"
    )


def violations_in(path: Path, tree: ast.Module, usage: Usage) -> list[str]:
    methods = child_functions(tree, (ast.ClassDef,))
    nested = child_functions(tree, FUNCS)
    relative = display(path)
    functions = [node for node in ast.walk(tree) if isinstance(node, FUNCS)]
    found = [violation_for(node, relative, methods=methods, nested=nested, usage=usage) for node in functions]

    return [hit for hit in found if hit is not None]


def stale(trees: dict[Path, ast.Module]) -> list[str]:
    defined = {
        f"{display(path)}::{node.name}"
        for path, tree in trees.items()
        for node in ast.walk(tree)
        if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef)
    }
    gone = [entry for entry in sorted(KEPT) if not (ROOT / entry.split("::", maxsplit=1)[0]).exists()]
    gone += [entry for entry in sorted(KEPT) if entry not in defined and entry not in gone]

    return [f"{entry.split('::', maxsplit=1)[0]}:0: kept entry {entry} names no function; delete it" for entry in gone]


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for(NAME)
    trees = {path: ast.parse(path.read_text(encoding="utf-8"), filename=str(path)) for path in files}
    exported = frozenset(
        alias.name
        for tree in trees.values()
        for node in ast.walk(tree)
        if isinstance(node, ast.ImportFrom)
        for alias in node.names
    )
    usage = Usage(calls_by_name(trees), value_names(trees), match_arm_calls(trees), exported)
    hits = stale(trees) + [hit for path, tree in trees.items() for hit in violations_in(path, tree, usage)]

    return findings.report(NAME, hits, ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
