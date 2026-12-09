import ast
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from seedbed import config, findings
from seedbed.findings import Finding

NAME = "cognitive_complexity"
MAX_SCORE = config.option(NAME, "max_score", 15)
FUNCTIONS = (ast.FunctionDef, ast.AsyncFunctionDef)
LOOPS = (ast.For, ast.AsyncFor, ast.While)
TRIES = (ast.Try, getattr(ast, "TryStar", ast.Try))
NESTED_SCOPES = (*FUNCTIONS, ast.Lambda, ast.ClassDef)
ADVICE = "flatten it: return early instead of nesting, and move each branch that does real work into a named function"


def block_cost(statements: list[ast.stmt], depth: int) -> int:
    return sum(cost(statement, depth) for statement in statements)


def children_cost(node: ast.AST, depth: int) -> int:
    return sum(cost(child, depth) for child in ast.iter_child_nodes(node))


def is_elif(node: ast.If) -> bool:
    return len(node.orelse) == 1 and isinstance(node.orelse[0], ast.If) and node.orelse[0].col_offset == node.col_offset


def chain_cost(node: ast.If, depth: int) -> int:
    own = cost(node.test, depth) + block_cost(node.body, depth + 1)
    if not node.orelse:
        return own

    if is_elif(node):
        return own + 1 + chain_cost(node.orelse[0], depth)

    return own + 1 + block_cost(node.orelse, depth + 1)


def loop_cost(node: ast.For | ast.AsyncFor | ast.While, depth: int) -> int:
    head = node.test if isinstance(node, ast.While) else node.iter
    after = 1 + block_cost(node.orelse, depth + 1) if node.orelse else 0

    return 1 + depth + cost(head, depth) + block_cost(node.body, depth + 1) + after


def try_cost(node: ast.Try, depth: int) -> int:
    handlers = sum(1 + depth + block_cost(handler.body, depth + 1) for handler in node.handlers)
    plain = [*node.body, *node.orelse, *node.finalbody]

    return handlers + block_cost(plain, depth)


def match_cost(node: ast.Match, depth: int) -> int:
    return 1 + depth + sum(block_cost(case.body, depth + 1) for case in node.cases)


def if_cost(node: ast.If, depth: int) -> int:
    return 1 + depth + chain_cost(node, depth)


def conditional_cost(node: ast.IfExp, depth: int) -> int:
    return 1 + depth + children_cost(node, depth + 1)


def operator_cost(node: ast.BoolOp, depth: int) -> int:
    return 1 + children_cost(node, depth)


def scope_cost(node: ast.AST, depth: int) -> int:
    return children_cost(node, depth + 1)


COSTS: dict[type[ast.AST], Callable[[Any, int], int]] = {
    ast.If: if_cost,
    ast.Match: match_cost,
    ast.IfExp: conditional_cost,
    ast.BoolOp: operator_cost,
    **dict.fromkeys(LOOPS, loop_cost),
    **dict.fromkeys(TRIES, try_cost),
    **dict.fromkeys(NESTED_SCOPES, scope_cost),
}


def cost(node: ast.AST, depth: int) -> int:
    return COSTS.get(type(node), children_cost)(node, depth)


def calls_itself(node: ast.AST, name: str) -> bool:
    if not isinstance(node, ast.Call):
        return False

    target = node.func
    is_method_call = (
        isinstance(target, ast.Attribute) and isinstance(target.value, ast.Name) and target.value.id == "self"
    )

    return (isinstance(target, ast.Name) and target.id == name) or (is_method_call and target.attr == name)


def score_of(function: ast.FunctionDef | ast.AsyncFunctionDef) -> int:
    recursion = sum(1 for node in ast.walk(function) if calls_itself(node, function.name))

    return block_cost(function.body, 0) + recursion


def outer_functions(node: ast.AST) -> list[ast.FunctionDef | ast.AsyncFunctionDef]:
    found: list[ast.FunctionDef | ast.AsyncFunctionDef] = []

    for child in ast.iter_child_nodes(node):
        found.extend([child] if isinstance(child, FUNCTIONS) else outer_functions(child))

    return found


def findings_in(path: Path) -> list[Finding]:
    functions = outer_functions(ast.parse(path.read_text(), filename=str(path)))
    scored = [(function, score_of(function)) for function in functions]

    return [
        (function.lineno, f"{function.name} has a cognitive complexity of {score} (at most {MAX_SCORE})")
        for function, score in scored
        if score > MAX_SCORE
    ]


def main(argv: list[str]) -> int:
    return findings.main(NAME, findings_in, argv, advice=ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
