import ast
import sys
from pathlib import Path

from seedbed import config, findings
from seedbed.annotations import annotated_parameters, annotation_names
from seedbed.findings import Finding
from seedbed.scan import SOURCE

NAME = "no_deps_bags"
PARAM_SUFFIXES = config.words(NAME, "parameter_suffixes", ("Deps", "Dependencies", "Runtime"))
CLASS_SUFFIXES = config.words(NAME, "class_suffixes", ("Deps", "Dependencies", "Runtime", "Controls"))
DEFS = (ast.FunctionDef, ast.AsyncFunctionDef)


def bag_parameters(node: ast.FunctionDef | ast.AsyncFunctionDef) -> list[Finding]:
    annotated = annotated_parameters(node)
    bags = [
        (arg, annotation)
        for arg, annotation in annotated
        if any(name.endswith(PARAM_SUFFIXES) for name in annotation_names(annotation))
    ]

    return [(arg.lineno, f"parameter {arg.arg}: {ast.unparse(annotation)} is a deps bag") for arg, annotation in bags]


def findings_in(path: Path) -> list[Finding]:
    tree = ast.parse(path.read_text(), filename=str(path))
    found: list[Finding] = []

    for node in ast.walk(tree):
        found += bag_parameters(node) if isinstance(node, DEFS) else []
        found += (
            [(node.lineno, f"class {node.name} is a deps bag")]
            if isinstance(node, ast.ClassDef) and node.name.endswith(CLASS_SUFFIXES)
            else []
        )

    return sorted(found)


def main(argv: list[str]) -> int:
    return findings.main(
        NAME,
        findings_in,
        argv,
        advice="pass the collaborator a function needs, or import its module; never a bag of dependencies",
        scope=SOURCE,
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
