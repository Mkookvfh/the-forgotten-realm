#!/usr/bin/env python3
"""Prepare optional user-provided asset ZIPs for Vite/Capacitor builds."""
from __future__ import annotations
import json, shutil, zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public" / "assets" / "dungeons"
PUBLIC = ROOT / "public" / "assets"

def safe_parts(name):
    path = PurePosixPath(name.replace("\\", "/"))
    if path.is_absolute() or any(part in ("", ".", "..") for part in path.parts):
        return None
    return path.parts

def copy_zip_members(archive, destination, predicate):
    destination.mkdir(parents=True, exist_ok=True)
    copied = []
    with zipfile.ZipFile(archive) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            parts = safe_parts(info.filename)
            if not parts or not predicate(parts):
                continue
            out = destination.joinpath(*parts)
            out.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, out.open("wb") as dst:
                shutil.copyfileobj(src, dst)
            copied.append(out)
    return copied

def process_skeletons():
    archive = SOURCE / "KayKit_Skeletons_1.1_FREE.zip"
    if not archive.exists():
        print("KayKit Skeleton ZIP absent; using existing enemy sprites.")
        return
    target = PUBLIC / "characters" / "kaykit-skeletons"
    copied = copy_zip_members(
        archive, target,
        lambda parts: any(
            parts[i].lower() == "characters" and
            i + 1 < len(parts) and parts[i + 1].lower() == "gltf"
            for i in range(len(parts) - 1)
        ) and Path(parts[-1]).suffix.lower() in (".glb", ".gltf", ".bin", ".png", ".jpg", ".jpeg")
    )
    model = next((p for p in copied if p.name.lower() == "skeleton_minion.glb"), None)
    if model:
        stable = target / "Skeleton_Minion.glb"
        shutil.copy2(model, stable)
        (target / "manifest.json").write_text(
            json.dumps({"model": "Skeleton_Minion.glb"}, indent=2) + "\n",
            encoding="utf-8"
        )
        print("Prepared KayKit Minion character model.")
    else:
        print("::warning::Skeleton_Minion.glb missing; sprite fallback remains active.")
    with zipfile.ZipFile(archive) as zf:
        lic = next((i for i in zf.infolist() if Path(i.filename).name.lower() in ("license.txt", "license")), None)
        if lic:
            with zf.open(lic) as src, (target / "License.txt").open("wb") as dst:
                shutil.copyfileobj(src, dst)
    archive.unlink()

def process_kenney(filename, folder, suffixes):
    archive = SOURCE / filename
    if not archive.exists():
        print("Optional archive absent:", filename)
        return
    target = PUBLIC / folder
    copied = copy_zip_members(archive, target, lambda parts: Path(parts[-1]).suffix.lower() in suffixes)
    files = sorted(p.relative_to(target).as_posix() for p in copied)
    (target / "asset-manifest.json").write_text(
        json.dumps({"files": files}, indent=2) + "\n", encoding="utf-8"
    )
    print("Prepared", len(files), "files from", filename)
    archive.unlink()

def main():
    process_skeletons()
    process_kenney("kenney_skyboxes.zip", "skyboxes/kenney",
                   (".png", ".jpg", ".jpeg", ".hdr", ".exr", ".webp"))
    process_kenney("kenney_retro-textures-fantasy.zip", "textures/kenney-fantasy",
                   (".png", ".jpg", ".jpeg", ".webp", ".json", ".mtl"))

if __name__ == "__main__":
    main()
