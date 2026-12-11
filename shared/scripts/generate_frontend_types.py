#!/usr/bin/env python3
"""Generate or verify shared/types/frontend-types.ts from shared/contracts/openapi.yaml."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[2]
OPENAPI_PATH = ROOT / "shared" / "contracts" / "openapi.yaml"
OUTPUT_PATH = ROOT / "shared" / "types" / "frontend-types.ts"

HEADER = """/**
 * AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.
 * Source: shared/contracts/openapi.yaml
 * Regenerate: python3 shared/scripts/generate_frontend_types.py
 */

"""

DIGITAL_TWIN_PROPS = """
/**
 * Props contract for Member 4's root 3D component consumed by Member 1's pages.
 * Defined in shared/contracts/visualization-contract.md.
 */
export interface DigitalTwinCanvasProps {
  visualization: VisualizationData | null;
  selectedFactoryId?: string | null;
  onSelectFactory?: (factoryId: string) => void;
  showRejectedHeat?: boolean;
  isLoading?: boolean;
}
"""


def ref_name(ref: str) -> str:
    return ref.split("/")[-1]


def schema_to_ts(schema: dict[str, Any]) -> str:
    if "$ref" in schema:
        return ref_name(schema["$ref"])

    if "oneOf" in schema:
        parts = [schema_to_ts(item) for item in schema["oneOf"]]
        return " | ".join(parts)

    if "enum" in schema:
        return " | ".join(f'"{v}"' for v in schema["enum"])

    schema_type = schema.get("type")
    if isinstance(schema_type, list):
        non_null = [t for t in schema_type if t != "null"]
        has_null = "null" in schema_type
        if len(non_null) == 1:
            base = schema_to_ts({**schema, "type": non_null[0]})
            return f"{base} | null" if has_null else base

    if schema_type == "string":
        return "string"
    if schema_type in ("number", "integer"):
        return "number"
    if schema_type == "boolean":
        return "boolean"
    if schema_type == "null":
        return "null"
    if schema_type == "array":
        items = schema.get("items", {})
        item_ts = schema_to_ts(items)
        if " | " in item_ts:
            return f"({item_ts})[]"
        return f"{item_ts}[]"
    if schema_type == "object":
        if schema.get("additionalProperties") is True and "properties" not in schema:
            return "Record<string, unknown>"
        props = schema.get("properties", {})
        if not props:
            return "Record<string, unknown>"
        required = set(schema.get("required", []))
        lines = ["{"]
        for prop_name, prop_schema in props.items():
            opt = "" if prop_name in required else "?"
            lines.append(f"  {prop_name}{opt}: {schema_to_ts(prop_schema)};")
        lines.append("}")
        return "\n".join(lines)

    return "unknown"


def render_schemas(spec: dict[str, Any]) -> str:
    schemas: dict[str, Any] = spec.get("components", {}).get("schemas", {})
    blocks: list[str] = [HEADER.rstrip("\n"), ""]

    for name, schema in schemas.items():
        if "enum" in schema:
            ts_type = schema_to_ts(schema)
            blocks.append(f"export type {name} = {ts_type};\n")
        elif schema.get("type") == "object" and "properties" in schema:
            required = set(schema.get("required", []))
            lines = [f"export interface {name} {{"]
            for prop_name, prop_schema in schema["properties"].items():
                opt = "" if prop_name in required else "?"
                prop_ts = schema_to_ts(prop_schema)
                if "\n" in prop_ts:
                    prop_ts = prop_ts.replace("\n", "\n  ")
                lines.append(f"  {prop_name}{opt}: {prop_ts};")
            lines.append("}")
            blocks.append("\n".join(lines) + "\n")
        else:
            blocks.append(f"export type {name} = {schema_to_ts(schema)};\n")

    blocks.append(DIGITAL_TWIN_PROPS.strip("\n") + "\n")
    return "\n".join(blocks)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify frontend-types.ts matches openapi.yaml without writing.",
    )
    args = parser.parse_args()

    spec = yaml.safe_load(OPENAPI_PATH.read_text(encoding="utf-8"))
    generated = render_schemas(spec)

    if args.check:
        if not OUTPUT_PATH.exists():
            print(f"ERROR: {OUTPUT_PATH} does not exist.", file=sys.stderr)
            return 1
        current = OUTPUT_PATH.read_text(encoding="utf-8")
        if current != generated:
            print(
                f"ERROR: {OUTPUT_PATH} is out of sync with {OPENAPI_PATH}. "
                "Run: python3 shared/scripts/generate_frontend_types.py",
                file=sys.stderr,
            )
            return 1
        print(f"OK: {OUTPUT_PATH.relative_to(ROOT)} matches {OPENAPI_PATH.relative_to(ROOT)}.")
        return 0

    OUTPUT_PATH.write_text(generated, encoding="utf-8")
    print(f"Generated {OUTPUT_PATH.relative_to(ROOT)} from {OPENAPI_PATH.relative_to(ROOT)}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
