import ast
import importlib.util
import subprocess
import sys
from pathlib import Path

from seedbed import config, findings, scan
from seedbed.scan import ROOT

NAME = "unused"
MIN_CONFIDENCE = config.option(NAME, "min_confidence", 60)
ALEMBIC = "Alembic reads it from every migration module by name"
SQLALCHEMY = "SQLAlchemy reads or calls it on a TypeDecorator by name"
PYDANTIC = "Pydantic reads it from the model class by name"
FRAMEWORK_NAMES = {
    **dict.fromkeys(("revision", "down_revision", "branch_labels", "depends_on", "upgrade", "downgrade"), ALEMBIC),
    **dict.fromkeys(("impl", "cache_ok", "process_bind_param", "process_result_value"), SQLALCHEMY),
    **dict.fromkeys(("model_config",), PYDANTIC),
}
IGNORE_NAMES = FRAMEWORK_NAMES | config.reasons(NAME, "ignore_names")
REGISTERING_DECORATORS = (
    "@*.get",
    "@*.post",
    "@*.put",
    "@*.patch",
    "@*.delete",
    "@*.head",
    "@*.options",
    "@*.route",
    "@*.websocket",
    "@*.middleware",
    "@*.exception_handler",
    "@*.on_event",
    "@*.task",
    "@*.command",
    "@*.callback",
    "@*.fixture",
    "@*.listens_for",
    "@*validator",
    "@*serializer",
)
IGNORE_DECORATORS = (*REGISTERING_DECORATORS, *config.words(NAME, "ignore_decorators", ()))
ADVICE = "delete it, or list the name in ignore_names with what reads it"
MISSING = "vulture is not installed for this interpreter; add it to the dev dependencies"


def field_lines(path: Path) -> set[int]:
    tree = ast.parse(path.read_text(), filename=str(path))
    bodies = [node.body for node in ast.walk(tree) if isinstance(node, ast.ClassDef)]

    return {statement.lineno for body in bodies for statement in body if isinstance(statement, ast.AnnAssign)}


def is_field(hit: str) -> bool:
    name, _, rest = hit.partition(":")
    number = rest.partition(":")[0]
    if "unused variable" not in rest or not number.isdigit() or not (ROOT / name).is_file():
        return False

    return int(number) in field_lines(ROOT / name)


def is_under(hit: str, held: tuple[Path, ...]) -> bool:
    path = (ROOT / hit.split(":", 1)[0]).resolve()

    return any(path == folder or folder in path.parents for folder in held)


def vulture_hits(held: tuple[Path, ...], scanned: tuple[Path, ...]) -> list[str]:
    files = [scan.relative(path) for path in scan.python_files(scanned)]
    cmd = [sys.executable, "-P", "-m", "vulture", *files, f"--min-confidence={MIN_CONFIDENCE}"]

    cmd.extend(["--ignore-names", ",".join(sorted(IGNORE_NAMES))])
    cmd.extend(["--ignore-decorators", ",".join(IGNORE_DECORATORS)])

    result = subprocess.run(cmd, check=False, capture_output=True, text=True, cwd=ROOT)
    if result.returncode not in (0, 3):
        output = result.stderr or result.stdout
        detail = output.strip() or f"exit {result.returncode}"
        raise RuntimeError(f"vulture failed: {detail}")

    lines = [line.removeprefix("./") for line in result.stdout.splitlines()]

    return [line for line in lines if is_under(line, held) and not is_field(line)]


def main(argv: list[str]) -> int:
    if importlib.util.find_spec("vulture") is None:
        sys.stderr.write(f"{NAME}: {MISSING}\n")

        return 2

    paths = tuple(Path(arg).resolve() for arg in argv)
    held = paths[:1] or tuple(folder.resolve() for folder in scan.dirs_for(NAME, scan.SOURCE))
    scanned = paths or tuple(dict.fromkeys((*held, *(folder.resolve() for folder in scan.dirs_for(NAME, scan.ALL)))))

    return findings.report(NAME, vulture_hits(held, scanned), ADVICE)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
