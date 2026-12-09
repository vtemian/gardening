import ast
import sys
from pathlib import Path

from seedbed import findings
from seedbed.findings import Finding
from seedbed.scan import SOURCE

SEQUENCE_TYPES = frozenset({"list", "tuple", "Sequence"})
SEQUENCES = (ast.List, ast.Tuple, ast.ListComp)
COMPREHENSIONS = (ast.ListComp, ast.SetComp, ast.GeneratorExp)
TYPE_ALIAS = getattr(ast, "TypeAlias", ast.AnnAssign)
ALIAS_STATEMENTS = (ast.Assign, ast.AnnAssign, TYPE_ALIAS)
NESTED_TYPE = "a tuple type is a type argument, or a list sits in a list or tuple; use a NamedTuple or dataclass"
NESTED_SEQUENCE = "a list, tuple, set or generator is built of lists or tuples; build NamedTuple or dataclass records"
TUPLE_IN_DICT = "a tuple is a dict key or value; use a NamedTuple or dataclass"
POSITIONAL_READ = "a nested sequence is read by position; use a NamedTuple or dataclass and read its field"


def generic_name(node: ast.expr | None, aliases: dict[str, str]) -> str:
    if isinstance(node, ast.Name):
        return aliases.get(node.id, "")

    return node.value.id if isinstance(node, ast.Subscript) and isinstance(node.value, ast.Name) else ""


def alias_targets(node: ast.stmt) -> list[ast.expr]:
    if isinstance(node, ast.Assign):
        return node.targets

    if isinstance(node, ast.AnnAssign):
        return [node.target]

    return [node.name] if isinstance(node, TYPE_ALIAS) else []


def type_members(node: ast.expr) -> list[ast.expr]:
    if isinstance(node, (ast.Tuple, ast.List)):
        return [member for item in node.elts for member in type_members(item)]

    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.BitOr):
        return [*type_members(node.left), *type_members(node.right)]

    return [node]


def is_nested_type(node: ast.expr, aliases: dict[str, str]) -> bool:
    if not isinstance(node, ast.Subscript):
        return False

    arguments = {generic_name(member, aliases) for member in type_members(node.slice)}

    return "tuple" in arguments or (generic_name(node, {}) in SEQUENCE_TYPES and bool(arguments & SEQUENCE_TYPES))


def elements(node: ast.expr) -> list[ast.expr]:
    if isinstance(node, COMPREHENSIONS):
        return [node.elt]

    if isinstance(node, (ast.List, ast.Tuple)) and isinstance(node.ctx, ast.Load):
        return node.elts

    return node.elts if isinstance(node, ast.Set) else []


def entries(node: ast.expr) -> list[ast.expr | None]:
    if isinstance(node, ast.DictComp):
        return [node.key, node.value]

    return [*node.keys, *node.values] if isinstance(node, ast.Dict) else []


def is_positional_read(node: ast.expr) -> bool:
    if not (isinstance(node, ast.Subscript) and isinstance(node.value, ast.Subscript)):
        return False

    index = node.slice.operand if isinstance(node.slice, ast.UnaryOp) else node.slice
    inner = node.value.slice
    keyed = isinstance(inner, ast.Slice) or (isinstance(inner, ast.Constant) and isinstance(inner.value, str))

    return isinstance(index, ast.Constant) and isinstance(index.value, int) and not keyed


def findings_for(node: ast.expr, type_arguments: set[int], aliases: dict[str, str]) -> list[Finding]:
    found: list[Finding] = []

    if is_nested_type(node, aliases):
        found.append((node.lineno, NESTED_TYPE))

    if id(node) not in type_arguments and any(isinstance(item, SEQUENCES) for item in elements(node)):
        found.append((node.lineno, NESTED_SEQUENCE))

    if any(isinstance(entry, ast.Tuple) for entry in entries(node)):
        found.append((node.lineno, TUPLE_IN_DICT))

    if is_positional_read(node):
        found.append((node.lineno, POSITIONAL_READ))

    return found


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    expressions = [node for node in ast.walk(tree) if isinstance(node, ast.expr)]
    type_arguments = {id(node.slice) for node in expressions if isinstance(node, ast.Subscript)}

    statements = [node for node in ast.walk(tree) if isinstance(node, ALIAS_STATEMENTS)]
    aliases = {
        target.id: generic_name(node.value, {})
        for node in statements
        for target in alias_targets(node)
        if isinstance(target, ast.Name) and generic_name(node.value, {}) in SEQUENCE_TYPES
    }

    return sorted(finding for node in expressions for finding in findings_for(node, type_arguments, aliases))


def main(argv: list[str]) -> int:
    return findings.main(
        "nested_sequences",
        findings_in,
        argv,
        advice="a record held by a list, tuple, set or dict is a NamedTuple or dataclass, read by field name",
        scope=SOURCE,
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
