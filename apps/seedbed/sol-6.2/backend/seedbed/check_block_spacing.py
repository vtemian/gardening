import ast
import sys
from pathlib import Path

from seedbed import findings, scan
from seedbed.scan import python_files

BLOCKS = (
    ast.If,
    ast.For,
    ast.AsyncFor,
    ast.While,
    ast.Try,
    ast.With,
    ast.AsyncWith,
    ast.Match,
)


def header_names(node: ast.stmt) -> set[str]:
    heads: list[ast.expr] = []

    if isinstance(node, ast.If | ast.While):
        heads = [node.test]
    elif isinstance(node, ast.For | ast.AsyncFor):
        heads = [node.iter]
    elif isinstance(node, ast.With | ast.AsyncWith):
        heads = [item.context_expr for item in node.items]
    elif isinstance(node, ast.Match):
        heads = [node.subject]

    return {name.id for head in heads for name in ast.walk(head) if isinstance(name, ast.Name)}


def bound_by(stmt: ast.stmt) -> set[str]:
    targets: list[ast.expr] = []

    if isinstance(stmt, ast.Assign):
        targets = list(stmt.targets)
    elif isinstance(stmt, ast.AnnAssign | ast.AugAssign) and stmt.target is not None:
        targets = [stmt.target]

    return {name.id for target in targets for name in ast.walk(target) if isinstance(name, ast.Name)}


def crowded_above(body: list[ast.stmt], index: int) -> bool:
    if index == 0:
        return False

    block = body[index]
    previous = body[index - 1]
    ends = previous.end_lineno or previous.lineno
    if block.lineno - ends != 1:
        return False

    return not (bound_by(previous) & header_names(block))


def crowded_below(body: list[ast.stmt], index: int) -> ast.stmt | None:
    if index + 1 >= len(body):
        return None

    block = body[index]
    following = body[index + 1]
    ends = block.end_lineno or block.lineno

    return following if following.lineno - ends == 1 else None


def violations_at(body: list[ast.stmt], index: int, relative: str) -> list[str]:
    hits: list[str] = []

    if crowded_above(body, index):
        hits.append(f"{relative}:{body[index].lineno}: this block needs a blank line above it")

    following = crowded_below(body, index)
    if following is not None:
        hits.append(f"{relative}:{following.lineno}: this needs a blank line above it, the block ended")

    return hits


def violations_in(path: Path) -> list[str]:
    source = path.read_text(encoding="utf-8")
    relative = scan.relative(path)
    tree = ast.parse(source, filename=str(path))
    bodies = [body for parent in ast.walk(tree) if isinstance(body := getattr(parent, "body", None), list)]
    blocks = [(body, index) for body in bodies for index, stmt in enumerate(body) if isinstance(stmt, BLOCKS)]

    return sorted({hit for body, index in blocks for hit in violations_at(body, index, relative)})


def main(argv: list[str]) -> int:
    files = python_files(tuple(Path(arg) for arg in argv)) if argv else scan.files_for("block_spacing")
    hits = [hit for path in files for hit in violations_in(path)]

    return findings.report("block_spacing", hits, "separate a block from its neighbours with one blank line")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
