import ast
import sys
from pathlib import Path

from seedbed import config, findings, scan
from seedbed.findings import Finding
from seedbed.scan import ROOT, python_files

NAME = "classes"
ADAPTERS = config.reasons(NAME, "adapters")
EXCEPTION_SUFFIXES = ("Error", "Warning", "Exception")
SHAPE_BASES = frozenset(
    {
        "Exception",
        "BaseException",
        "Protocol",
        "TypedDict",
        "NamedTuple",
        "Enum",
        "StrEnum",
        "IntEnum",
        "Flag",
        "IntFlag",
        "BaseModel",
        "BaseSettings",
        "SQLModel",
        "DeclarativeBase",
        "MappedAsDataclass",
        *config.words(NAME, "extra_bases", ()),
    }
)
ADVICE = "use functions and dataclasses; list a real adapter in adapters with what it wraps"


def base_name(base: ast.expr) -> str:
    if isinstance(base, ast.Subscript):
        return base_name(base.value)

    if isinstance(base, ast.Attribute):
        return base.attr

    return base.id if isinstance(base, ast.Name) else ""


def classes_in(tree: ast.AST) -> list[ast.ClassDef]:
    return [node for node in ast.walk(tree) if isinstance(node, ast.ClassDef)]


def shapes_among(classes: list[ast.ClassDef], known: frozenset[str]) -> frozenset[str]:
    grown = known | {node.name for node in classes if any(base_name(base) in known for base in node.bases)}

    return grown if grown == known else shapes_among(classes, grown)


def is_allowed_shape(node: ast.ClassDef, shapes: frozenset[str]) -> bool:
    bases = [base_name(base) for base in node.bases]
    decorators = [decorator.func if isinstance(decorator, ast.Call) else decorator for decorator in node.decorator_list]

    return any(base_name(target) == "dataclass" for target in decorators) or any(
        name in shapes or name.endswith(EXCEPTION_SUFFIXES) for name in bases
    )


def findings_in(path: Path, tree: ast.AST, shapes: frozenset[str]) -> list[Finding]:
    plain = [
        node
        for node in classes_in(tree)
        if not is_allowed_shape(node, shapes) and findings.key_for(path, node.name) not in ADAPTERS
    ]

    return sorted(
        (node.lineno, f"class {node.name} is not a dataclass, exception, protocol, enum, model or listed adapter")
        for node in plain
    )


def exists(root: Path, key: str) -> bool:
    relative, _, name = key.partition("::")
    path = root / relative
    if not path.is_file():
        return False

    return name in {node.name for node in classes_in(ast.parse(path.read_text(), filename=str(path)))}


def stale(entries: dict[str, str], root: Path = ROOT) -> list[str]:
    gone = [key for key in entries if not exists(root, key)]

    return [f"{key.partition('::')[0]}:0: adapters entry {key} names no class; delete it" for key in gone]


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for(NAME)
    trees = {path: ast.parse(path.read_text(), filename=str(path)) for path in files}
    every = [node for tree in trees.values() for node in classes_in(tree)]
    shapes = shapes_among(every, SHAPE_BASES)
    hits = [
        f"{findings.shown(path)}:{line}: {text}"
        for path, tree in trees.items()
        for line, text in findings_in(path, tree, shapes)
    ]
    extra = [] if argv else stale(ADAPTERS)

    return findings.report(NAME, hits + extra, ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
