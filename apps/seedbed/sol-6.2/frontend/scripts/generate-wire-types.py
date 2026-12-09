import json
from pathlib import Path

from app.schemas import IncidentView, MonitorDetail, MonitorInput, MonitorView, PublicIncident, PublicStatus
from pydantic.json_schema import models_json_schema

SCALARS = {
    "boolean": "boolean",
    "integer": "number",
    "null": "null",
    "number": "number",
    "string": "string",
}


def type_expression(schema):
    if "$ref" in schema:
        prefix, name = schema["$ref"].rsplit("/", 1)
        if prefix == "#/$defs":
            return name

        raise ValueError(f"Unsupported reference: {schema['$ref']}")

    if "anyOf" in schema:
        return " | ".join(type_expression(member) for member in schema["anyOf"])

    if "const" in schema:
        return json.dumps(schema["const"])

    if "enum" in schema:
        return " | ".join(json.dumps(value) for value in schema["enum"])

    kind = schema["type"]
    if kind == "array":
        items = type_expression(schema["items"])
        return f"({items})[]" if " | " in items else f"{items}[]"

    if kind == "object":
        required = set(schema.get("required", []))
        fields = [
            f"  {field}{'' if field in required else '?'}: {type_expression(value)};"
            for field, value in schema["properties"].items()
        ]
        return "{\n" + "\n".join(fields) + "\n}"

    return SCALARS[kind]


response_models = [IncidentView, MonitorDetail, MonitorView, PublicIncident, PublicStatus]
exported_models = {model.__name__ for model in [MonitorInput, *response_models]}
_, schema = models_json_schema(
    [(MonitorInput, "validation"), *((model, "serialization") for model in response_models)]
)
declarations = []
for name, definition in sorted(schema["$defs"].items()):
    visibility = "export " if name in exported_models else ""
    declarations.append(f"{visibility}type {name} = {type_expression(definition)};")

destination = Path(__file__).resolve().parents[1] / "src/generated/wire-types.ts"
destination.write_text("\n\n".join(declarations) + "\n", encoding="utf-8")
