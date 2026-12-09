from fnmatch import fnmatch
from pathlib import Path

from seedbed import config
from seedbed.config import ROOT

SKIPPED_PARTS = frozenset(
    {
        ".venv",
        "venv",
        ".git",
        "node_modules",
        "__pycache__",
        "build",
        "dist",
        ".tox",
        ".mypy_cache",
        ".ruff_cache",
        "seedbed",
    }
)
ALL = "roots"
SOURCE = "source"


class ScanPathError(Exception):
    pass


def relative(path: Path) -> str:
    resolved = path.resolve()

    return resolved.relative_to(ROOT).as_posix() if resolved.is_relative_to(ROOT) else path.as_posix()


def is_skipped(path: Path, patterns: list[str]) -> bool:
    shown = relative(path)
    if SKIPPED_PARTS & set(Path(shown).parts):
        return True

    return any(fnmatch(shown, pattern) for pattern in patterns)


def python_files_under(path: Path) -> list[Path]:
    if not path.exists():
        raise ScanPathError(f"{path} is in a scan list and is not there")

    if path.is_file():
        return [path]

    patterns = config.excluded()

    return sorted(found for found in path.rglob("*.py") if not is_skipped(found, patterns))


def python_files(paths: tuple[Path, ...]) -> list[Path]:
    found = [file for path in paths for file in python_files_under(path)]

    return list(dict.fromkeys(found))


def dirs_for(check: str, scope: str) -> tuple[Path, ...]:
    named = config.table(check).get("roots")
    if isinstance(named, list):
        return tuple(ROOT / str(name) for name in named)

    names = config.source_dirs() if scope == SOURCE else config.all_dirs()

    return tuple(ROOT / name for name in names)


def files_for(check: str, scope: str = ALL) -> list[Path]:
    return python_files(dirs_for(check, scope))
