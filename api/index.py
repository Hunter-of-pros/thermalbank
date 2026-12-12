"""Vercel Python ASGI entrypoint for ThermalBank FastAPI backend."""

from pathlib import Path
import sys

_REPO_ROOT = Path(__file__).resolve().parents[1]
for _rel_dir in ("backend", "simulation-engine", "ai-engine"):
    _path = str(_REPO_ROOT / _rel_dir)
    if _path not in sys.path:
        sys.path.insert(0, _path)

from app.main import app  # noqa: E402, F401
