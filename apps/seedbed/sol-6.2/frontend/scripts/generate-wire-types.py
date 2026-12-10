import json
import subprocess
import sys
from pathlib import Path

from pydantic import TypeAdapter

frontend = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(frontend.parent / "backend"))
sys.dont_write_bytecode = True

from app.schemas import IncidentView, MonitorDetail, MonitorInput, MonitorView, PublicStatus

SCALARS = {
    "integer": "number",
    "number": "number",
    "string": "string",
    "boolean": "boolean",
    "null": "null",
}


def typescript_type(schema):
    if "$ref" in schema:
        return schema["$ref"].removeprefix("#/$defs/")
    if "enum" in schema:
        return " | ".join(map(json.dumps, schema["enum"]))
    if "anyOf" in schema:
        return " | ".join(map(typescript_type, schema["anyOf"]))
    if schema["type"] == "array":
        return f"Array<{typescript_type(schema['items'])}>"
    if schema["type"] == "object":
        required = set(schema.get("required", []))
        fields = (
            f"{json.dumps(name)}{'' if name in required else '?'}: {typescript_type(value)};"
            for name, value in schema["properties"].items()
        )
        return "{\n" + "\n".join(fields) + "\n}"
    return SCALARS[schema["type"]]


schemas, definitions = TypeAdapter.json_schemas([
    (MonitorInput, "validation", TypeAdapter(MonitorInput)),
    (MonitorView, "serialization", TypeAdapter(MonitorView)),
    (MonitorDetail, "serialization", TypeAdapter(MonitorDetail)),
    (IncidentView, "serialization", TypeAdapter(IncidentView)),
    (PublicStatus, "serialization", TypeAdapter(PublicStatus)),
    ("MonitorList", "serialization", TypeAdapter(list[MonitorView])),
])
exports = {model.__name__ for model, _ in schemas if model != "MonitorList"} | {"PublicIncident"}
declarations = [
    f"{'export ' if name in exports else ''}type {name} = {typescript_type(schema)};"
    for name, schema in sorted(definitions["$defs"].items())
]
declarations.append(f'export type MonitorList = {typescript_type(schemas["MonitorList", "serialization"])};')
path = frontend / "src/wire-types.ts"
path.write_text("\n\n".join(declarations) + "\n")
subprocess.run(
    [str(frontend / "node_modules/.bin/oxfmt"), "--write", str(path)],
    cwd=frontend,
    check=True,
)
