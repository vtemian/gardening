#!/usr/bin/env python3
"""Count the style items for a generated backend: ./count.py <dir with .py files>"""
import ast, glob, io, sys, tokenize

totals = {"lines": 0, "comments": 0, "docstrings": 0, "functions": 0, "underscore": 0, "single_letter": 0, "unannotated_return": 0}
for path in sorted(glob.glob(sys.argv[1].rstrip("/") + "/*.py")):
    source = open(path).read()
    tree = ast.parse(source)
    functions = [n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    totals["lines"] += len(source.splitlines())
    totals["comments"] += sum(t.type == tokenize.COMMENT for t in tokenize.generate_tokens(io.StringIO(source).readline))
    totals["docstrings"] += sum(
        1 for n in ast.walk(tree)
        if isinstance(n, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)) and ast.get_docstring(n)
    )
    totals["functions"] += len(functions)
    totals["underscore"] += sum(n.name.startswith("_") for n in functions)
    totals["unannotated_return"] += sum(n.returns is None for n in functions)
    for n in ast.walk(tree):
        if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store) and len(n.id) == 1:
            totals["single_letter"] += 1
        if isinstance(n, ast.arg) and len(n.arg) == 1:
            totals["single_letter"] += 1
print(sys.argv[1], totals)
