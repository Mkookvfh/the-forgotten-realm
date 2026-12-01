#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="$1"
OUTPUT="$2"
TEMP="$(mktemp -d)"
trap 'rm -rf "$TEMP"' EXIT

if [ ! -f "$ARCHIVE" ]; then
  echo "::notice::KayKit Skeleton archive not present; using existing enemy sprites"
  exit 0
fi

mkdir -p "$OUTPUT"
rm -rf "$OUTPUT"/*
unzip -q "$ARCHIVE" -d "$TEMP"

GLTF_ROOT="$(find "$TEMP" -type d \( -path '*/Assets/gltf' -o -iname 'gltf' \) -print -quit)"
if [ -n "$GLTF_ROOT" ]; then
  cp -a "$GLTF_ROOT/." "$OUTPUT/"
else
  while IFS= read -r MODEL; do
    [ -n "$MODEL" ] || continue
    MODEL_DIR="$(dirname "$MODEL")"
    RELATIVE_DIR="$(python3 -c 'import os,sys; print(os.path.relpath(sys.argv[1], sys.argv[2]))' "$MODEL_DIR" "$TEMP")"
    mkdir -p "$OUTPUT/$RELATIVE_DIR"
    cp -a "$MODEL_DIR/." "$OUTPUT/$RELATIVE_DIR/"
  done < <(find "$TEMP" -type f \( -iname '*.glb' -o -iname '*.gltf' \))
fi

python3 - "$OUTPUT" <<'PY'
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
models = sorted(
    p.relative_to(root).as_posix()
    for p in root.rglob("*")
    if p.is_file() and p.suffix.lower() in {".glb", ".gltf"}
)
if not models:
    print("::warning::KayKit archive contained no GLB/GLTF models; sprites will remain active")
    raise SystemExit(0)

(root / "manifest.json").write_text(
    json.dumps({"models": models}, ensure_ascii=False, indent=2) + "\n",
    encoding="utf-8"
)
print("Prepared KayKit Skeleton models:", len(models))
for model in models[:20]:
    print(" -", model)
PY

rm -f "$ARCHIVE"
