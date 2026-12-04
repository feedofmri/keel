"""Repository configuration (`.keel.toml`) with defaults."""

from __future__ import annotations

import sys
import tomllib
from dataclasses import dataclass, field
from pathlib import Path

from .types import DEFAULT_PROTECTED, DEFAULT_TEST_COMMAND


@dataclass
class KeelConfig:
    test_command: str = DEFAULT_TEST_COMMAND
    test_timeout: int = 300
    protected_globs: list[str] = field(default_factory=lambda: list(DEFAULT_PROTECTED))
    alpha: float = 0.1
    delta: float = 0.1
    k: int = 5
    temperature: float = 0.8
    models: list[str] = field(default_factory=lambda: ["muse-spark", "muse-spark-open"])
    attacker: str | None = "muse-spark"
    triage: str | None = None     # e.g. "muse-glimmer"
    explainer: str | None = None  # e.g. "muse-spark"
    calibration: str | None = None
    enable_auto_merge: bool = False
    labels: dict[str, str] = field(default_factory=lambda: {"AUTO-MERGE": "0e8a16", "NEEDS REVIEW": "fbca04"})

    @classmethod
    def load(cls, repo: str | Path) -> "KeelConfig":
        path = Path(repo) / ".keel.toml"
        cfg = cls()
        if not path.exists():
            return cfg
        data = tomllib.loads(path.read_text(encoding="utf-8"))
        data = data.get("keel", data)
        for k, v in data.items():
            if hasattr(cfg, k):
                setattr(cfg, k, v)
        # Older setups wrote `method = "crc"`. Keep those repositories running, but say what happens.
        if data.get("method", "ltt") != "ltt":
            print(f"[keel] .keel.toml: method = {data['method']!r} is no longer supported; using Learn-then-Test",
                  file=sys.stderr)
        if not 0 < cfg.alpha < 1:
            raise ValueError(".keel.toml: alpha must be in (0, 1)")
        return cfg
