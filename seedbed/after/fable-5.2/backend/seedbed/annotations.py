import ast
from collections.abc import Iterator


def parsed_string(node: ast.AST) -> ast.AST | None:
    if not isinstance(node, ast.Constant) or not isinstance(node.value, str):
        return None

    try:
        return ast.parse(node.value, mode="eval")
    except SyntaxError:
        return None


def annotation_nodes(annotation: ast.AST) -> Iterator[ast.AST]:
    for node in ast.walk(annotation):
        inner = parsed_string(node)
        yield from annotation_nodes(inner) if inner is not None else (node,)


def named(node: ast.AST) -> str:
    if isinstance(node, ast.Name):
        return node.id

    return node.attr if isinstance(node, ast.Attribute) else ""


def annotation_names(annotation: ast.AST) -> set[str]:
    return {named(node) for node in annotation_nodes(annotation)} - {""}


def annotated_parameters(node: ast.FunctionDef | ast.AsyncFunctionDef) -> list[tuple[ast.arg, ast.expr]]:
    arguments = node.args
    every = [*arguments.posonlyargs, *arguments.args, *arguments.kwonlyargs, arguments.vararg, arguments.kwarg]

    return [(arg, arg.annotation) for arg in every if arg is not None and arg.annotation is not None]
