import ast
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.check_no_coercion import scoped
from seedbed.findings import Finding
from seedbed.scan import ROOT, SOURCE

CHECK = "no_cast"
TYPING_MODULES = frozenset({"typing", "typing_extensions"})
MESSAGE = (
    "cast() tells the type checker something nobody checked; narrow with a test that fails loudly "
    "(`if value is None: raise ...`, `isinstance`) or fix the type where the value is made"
)
ADVICE = "a cast is a type: ignore with a nicer name; make the claim true at runtime instead"

ALLOWED = config.reasons(CHECK, "allowed")


def imported_casts(tree: ast.Module) -> set[str]:
    imports = [node for node in ast.walk(tree) if isinstance(node, ast.ImportFrom) and node.module in TYPING_MODULES]

    return {alias.asname or alias.name for node in imports for alias in node.names if alias.name == "cast"}


def typing_aliases(tree: ast.Module) -> set[str]:
    imports = [node for node in ast.walk(tree) if isinstance(node, ast.Import)]

    return {alias.asname or alias.name for node in imports for alias in node.names if alias.name in TYPING_MODULES}


def is_cast(node: ast.AST, casts: set[str], modules: set[str]) -> bool:
    if not isinstance(node, ast.Call):
        return False

    target = node.func
    if isinstance(target, ast.Name):
        return target.id in casts

    return (
        isinstance(target, ast.Attribute)
        and target.attr == "cast"
        and isinstance(target.value, ast.Name)
        and target.value.id in modules
    )


def owned_findings(path: Path) -> list[tuple[str, Finding]]:
    tree = ast.parse(path.read_text(), filename=str(path))
    casts = imported_casts(tree)
    modules = typing_aliases(tree)

    return [(owner, (node.lineno, MESSAGE)) for owner, node in scoped(tree) if is_cast(node, casts, modules)]


def findings_in(path: Path) -> list[Finding]:
    return sorted(finding for owner, finding in owned_findings(path) if findings.key_for(path, owner) not in ALLOWED)


def still_casts(root: Path, key: str) -> bool:
    relative, _, name = key.partition("::")
    path = root / relative

    return path.is_file() and name in {owner for owner, _finding in owned_findings(path)}


def stale(entries: dict[str, str], root: Path = ROOT) -> list[str]:
    gone = [key for key in entries if not still_casts(root, key)]

    return [f"{key.partition('::')[0]}:0: allowed entry {key} no longer casts; delete it" for key in gone]


def main(argv: list[str]) -> int:
    return findings.main(CHECK, findings_in, argv, advice=ADVICE, scope=SOURCE, stale=lambda: stale(ALLOWED))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
