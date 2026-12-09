import os
import tomllib
from pathlib import Path
from typing import TypeVar

TABLE = "seedbed"
ROOT_ENV = "SEEDBED_ROOT"
TEST_DIRS = ("tests", "test")
BASELINE = "seedbed/baseline.json"

Settings = dict[str, object]
Value = TypeVar("Value")


def find_root() -> Path:
    named = os.environ.get(ROOT_ENV)
    if named:
        return Path(named).resolve()

    here = Path.cwd().resolve()
    holders = [folder for folder in (here, *here.parents) if (folder / "pyproject.toml").is_file()]

    return holders[0] if holders else here


def load(root: Path) -> Settings:
    pyproject = root / "pyproject.toml"
    if not pyproject.is_file():
        return {}

    tool = tomllib.loads(pyproject.read_text(encoding="utf-8")).get("tool", {})
    table = tool.get(TABLE, {})

    return table if isinstance(table, dict) else {}


ROOT = find_root()
SETTINGS = load(ROOT)


def table(check: str) -> Settings:
    found = SETTINGS.get(check, {})

    return found if isinstance(found, dict) else {}


def option(check: str, name: str, default: Value) -> Value:
    found = table(check).get(name, default)

    return found if isinstance(found, type(default)) else default


def reasons(check: str, name: str) -> dict[str, str]:
    found = table(check).get(name, {})
    if not isinstance(found, dict):
        return {}

    return {str(key): str(reason) for key, reason in found.items()}


def words(check: str, name: str, default: tuple[str, ...]) -> tuple[str, ...]:
    found = table(check).get(name)
    if not isinstance(found, list):
        return default

    return tuple(str(word) for word in found)


def listed(name: str) -> list[str] | None:
    named = os.environ.get(f"SEEDBED_{name.upper()}")
    if named is not None:
        return [part for part in named.split(",") if part]

    found = SETTINGS.get(name)

    return [str(part) for part in found] if isinstance(found, list) else None


def packages(root: Path) -> list[str]:
    folders = sorted(folder for folder in root.iterdir() if folder.is_dir() and (folder / "__init__.py").is_file())

    return [folder.name for folder in folders if folder.name not in TEST_DIRS and folder.name != "seedbed"]


def source_dirs(root: Path = ROOT) -> list[str]:
    named = listed("source")
    if named is not None:
        return named

    if (root / "src").is_dir():
        return ["src"]

    return packages(root) or ["."]


def all_dirs(root: Path = ROOT) -> list[str]:
    named = listed("roots")
    if named is not None:
        return named

    tests = [name for name in TEST_DIRS if (root / name).is_dir()]

    return [*source_dirs(root), *tests]


def enabled() -> list[str]:
    return listed("checks") or []


def excluded() -> list[str]:
    return listed("exclude") or []


def baseline_path(root: Path = ROOT) -> Path:
    named = SETTINGS.get("baseline", BASELINE)
    path = (root / (named if isinstance(named, str) else BASELINE)).resolve()
    if not path.is_relative_to(root.resolve()):
        raise SystemExit(f"seedbed: the baseline must be a file inside the project, not {named}")

    return path
