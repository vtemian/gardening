import ast
import sys
from dataclasses import dataclass
from pathlib import Path

from seedbed import config, findings, scan
from seedbed.scan import python_files

NAME = "one_liners"
FUNCS = (ast.FunctionDef, ast.AsyncFunctionDef)
COMPOUND = (ast.For, ast.AsyncFor, ast.While, ast.If, ast.Try, ast.TryStar, ast.With, ast.AsyncWith, ast.Match)
ADVICE = "write the expression where it is used, or name in kept what forces the function to exist"
KEPT = config.reasons(NAME, "kept")


@dataclass(frozen=True)
class Module:
    path: Path
    shown: str
    dotted: str
    tree: ast.Module


@dataclass(frozen=True)
class Short:
    module: Module
    node: ast.FunctionDef | ast.AsyncFunctionDef
    owner: str


def dotted_of(path: Path) -> str:
    parts = list(path.with_suffix("").parts)
    start = parts.index("src") + 1 if "src" in parts else max(len(parts) - 1, 0)
    names = [part for part in parts[start:] if part != "__init__"]

    return ".".join(names)


def is_stub(stmt: ast.stmt) -> bool:
    if isinstance(stmt, ast.Pass):
        return True

    if isinstance(stmt, ast.Expr) and isinstance(stmt.value, ast.Constant):
        return True

    if not (isinstance(stmt, ast.Raise) and isinstance(stmt.exc, ast.Call)):
        return False

    return isinstance(stmt.exc.func, ast.Name) and stmt.exc.func.id == "NotImplementedError"


def is_short(node: ast.FunctionDef | ast.AsyncFunctionDef) -> bool:
    if len(node.body) != 1 or node.decorator_list:
        return False

    if node.name.startswith("__") and node.name.endswith("__"):
        return False

    stmt = node.body[0]

    return not isinstance(stmt, COMPOUND) and not is_stub(stmt)


def shorts_in(module: Module) -> list[Short]:
    classes = [node for node in ast.walk(module.tree) if isinstance(node, ast.ClassDef)]
    owners = {id(child): owner.name for owner in classes for child in owner.body}
    nodes = [node for node in ast.walk(module.tree) if isinstance(node, FUNCS) and is_short(node)]

    return [Short(module, node, owners.get(id(node), "")) for node in nodes]


def key_of(short: Short) -> str:
    name = f"{short.owner}.{short.node.name}" if short.owner else short.node.name

    return f"{short.module.shown}::{name}"


def imported_modules(tree: ast.Module) -> dict[str, str]:
    plain = [node for node in ast.walk(tree) if isinstance(node, ast.Import)]
    froms = [node for node in ast.walk(tree) if isinstance(node, ast.ImportFrom) and node.module]
    found = {alias.asname or alias.name: alias.name for node in plain for alias in node.names}
    found |= {alias.asname or alias.name: f"{node.module}.{alias.name}" for node in froms for alias in node.names}

    return found


def value_reads(module: Module) -> set[str]:
    callees = {id(node.func) for node in ast.walk(module.tree) if isinstance(node, ast.Call)}
    loads = [
        node
        for node in ast.walk(module.tree)
        if isinstance(node, ast.Name | ast.Attribute) and isinstance(node.ctx, ast.Load) and id(node) not in callees
    ]
    imported = imported_modules(module.tree)
    names = [node.id for node in loads if isinstance(node, ast.Name)]
    local = {f"{module.dotted}.{name}" for name in names} | {imported[name] for name in names if name in imported}
    attributes = [node for node in loads if isinstance(node, ast.Attribute)]
    through = {
        f"{imported[node.value.id]}.{node.attr}"
        for node in attributes
        if isinstance(node.value, ast.Name) and node.value.id in imported
    }
    methods = {f".{node.attr}" for node in attributes}

    return local | through | methods


def is_passed_by_name(short: Short, reads: set[str]) -> bool:
    if short.owner:
        return f".{short.node.name}" in reads

    return f"{short.module.dotted}.{short.node.name}" in reads


def loaded(path: Path) -> Module:
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    return Module(path, scan.relative(path), dotted_of(path), tree)


def main(argv: list[str]) -> int:
    checked_files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for(NAME, scan.SOURCE)
    read_files = checked_files if argv else scan.files_for(NAME)
    checked = [loaded(path) for path in checked_files]
    reads = {read for path in read_files for read in value_reads(loaded(path))}
    shorts = [short for module in checked for short in shorts_in(module)]
    live = {key_of(short) for short in shorts}
    gone = (
        []
        if argv
        else [
            f"{key.partition('::')[0]}:0: kept entry {key} names no one-statement function; delete it"
            for key in sorted(KEPT)
            if key not in live
        ]
    )
    found = [short for short in shorts if key_of(short) not in KEPT and not is_passed_by_name(short, reads)]
    hits = gone + [f"{short.module.shown}:{short.node.lineno}: {short.node.name!r} is one statement" for short in found]

    return findings.report(NAME, hits, ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
