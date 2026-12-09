import ast
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.findings import Finding

MAX_DEPTH = config.option("nesting", "max_depth", 1)
SCOPES = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Lambda)
CONTROL = (ast.If, ast.For, ast.AsyncFor, ast.While, ast.Try, ast.TryStar, ast.With, ast.AsyncWith, ast.Match)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)


def level_of(parent: ast.AST, child: ast.AST, depth: int) -> int:
    if isinstance(parent, ast.If) and isinstance(child, ast.If) and parent.orelse == [child]:
        return depth

    return depth + isinstance(child, CONTROL)


def visit(parent: ast.AST, child: ast.AST, depth: int) -> list[int]:
    level = level_of(parent, child, depth)
    deeper = level > depth and level > MAX_DEPTH
    own = [child.lineno] if deeper and isinstance(child, CONTROL) else []

    return own + too_deep(child, level)


def too_deep(node: ast.AST, depth: int) -> list[int]:
    return [
        line
        for child in ast.iter_child_nodes(node)
        if not isinstance(child, SCOPES)
        for line in visit(node, child, depth)
    ]


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    functions = [node for node in ast.walk(tree) if isinstance(node, FUNCTIONS)]

    return [
        (line, f"control flow nested deeper than {MAX_DEPTH} in {function.name}")
        for function in functions
        for line in too_deep(function, 0)
    ]


def main(argv: list[str]) -> int:
    return findings.main("nesting", findings_in, argv, advice="flatten with early returns, continue or helpers")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
