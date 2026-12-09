import ast
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.findings import Finding

NAME = "function_size"
MAX_LINES = config.option(NAME, "max_lines", 40)
MAX_LOCALS = config.option(NAME, "max_locals", 8)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
SCOPES = (*FUNCTIONS, ast.Lambda, ast.ClassDef)
COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
ADVICE = "the function does several jobs; give each one its own function, named for what it returns"


def own_nodes(node: ast.AST) -> list[ast.AST]:
    children = [child for child in ast.iter_child_nodes(node) if not isinstance(child, (*SCOPES, *COMPREHENSIONS))]

    return [node, *(inner for child in children for inner in own_nodes(child))]


def local_names(function: ast.FunctionDef | ast.AsyncFunctionDef) -> set[str]:
    nodes = [inner for statement in function.body for inner in own_nodes(statement)]

    return {node.id for node in nodes if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store)}


def body_lines(function: ast.FunctionDef | ast.AsyncFunctionDef, lines: list[str]) -> int:
    body = lines[function.body[0].lineno - 1 : function.end_lineno]

    return sum(1 for line in body if line.strip())


def findings_for(function: ast.FunctionDef | ast.AsyncFunctionDef, lines: list[str]) -> list[Finding]:
    length = body_lines(function, lines)
    held = len(local_names(function))
    found: list[Finding] = []

    if length > MAX_LINES:
        found.append((function.lineno, f"{function.name} is {length} lines long (at most {MAX_LINES})"))

    if held > MAX_LOCALS:
        found.append((function.lineno, f"{function.name} holds {held} local names (at most {MAX_LOCALS})"))

    return found


def findings_in(path: Path) -> list[Finding]:
    source = path.read_text()
    lines = source.splitlines()
    functions = [node for node in ast.walk(ast.parse(source, filename=str(path))) if isinstance(node, FUNCTIONS)]

    return sorted(found for function in functions for found in findings_for(function, lines))


def main(argv: list[str]) -> int:
    return findings.main(NAME, findings_in, argv, advice=ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
