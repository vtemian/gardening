import ast
import sys
from pathlib import Path, PurePosixPath

from seedbed import config, findings
from seedbed.findings import Finding
from seedbed.scan import ROOT, SOURCE

NAME = "tool_calls"


def configured_owners() -> dict[str, frozenset[str]]:
    found = config.table(NAME).get("owners", {})
    if not isinstance(found, dict):
        return {}

    return {str(tool): frozenset(map(str, files)) for tool, files in found.items() if isinstance(files, list)}


OWNERS = configured_owners()
SPAWNERS = frozenset(
    {
        "run",
        "create_subprocess_exec",
        "create_subprocess_shell",
        "Popen",
        "check_output",
        "check_call",
        "call",
        "system",
        "popen",
        "execvp",
        "execlp",
        "getoutput",
    }
)


def callee(node: ast.Call) -> str | None:
    if isinstance(node.func, ast.Name):
        return node.func.id

    return node.func.attr if isinstance(node.func, ast.Attribute) else None


def first_program(node: ast.Call) -> str | None:
    if not node.args:
        return None

    head = node.args[0]
    if isinstance(head, (ast.List, ast.Tuple)) and head.elts:
        head = head.elts[0]

    if not (isinstance(head, ast.Constant) and isinstance(head.value, str) and head.value.split()):
        return None

    return PurePosixPath(head.value.split()[0]).name


def findings_in(path: Path) -> list[Finding]:
    shown = findings.shown(path)
    calls = [node for node in ast.walk(ast.parse(path.read_text(), filename=str(path))) if isinstance(node, ast.Call)]
    spawns = [(node, first_program(node)) for node in calls if callee(node) in SPAWNERS]

    return [
        (node.lineno, f"{program} is called outside {', '.join(sorted(OWNERS[program]))}; call one of those instead")
        for node, program in spawns
        if program in OWNERS and not any(shown.endswith(owner) for owner in OWNERS[program])
    ]


def stale() -> list[str]:
    return [
        f"{owner}:0: owner of {tool} does not exist"
        for tool, owners in OWNERS.items()
        for owner in sorted(owners)
        if not (ROOT / owner).is_file()
    ]


def main(argv: list[str]) -> int:
    return findings.main(
        NAME,
        findings_in,
        argv,
        advice="add the call to the owning module and import that",
        scope=SOURCE,
        stale=stale,
    )


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
