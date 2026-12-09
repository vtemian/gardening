import importlib.util
import subprocess
import sys

from seedbed.config import ROOT

MISSING = 2


def is_installed(module: str) -> bool:
    return importlib.util.find_spec(module) is not None


def refused(check: str, module: str) -> int:
    sys.stderr.write(f"{check}: {module} is not installed for this interpreter; add it to the dev dependencies\n")

    return MISSING


def output_of(module: str, arguments: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-P", "-m", module, *arguments], check=False, capture_output=True, text=True, cwd=ROOT
    )
