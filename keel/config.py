"""Repository configuration (`.keel.toml`) with defaults."""

from __future__ import annotations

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
    method: str = "ltt"           # ltt (test labels) | noisy (test labels + human audit) | crc (legacy)
    delta: float = 0.1
    beta: float = 0.1             # reject tier: at most this share of rejected patches may be correct
    k: int = 5
    temperature: float = 0.8
    models: list[str] = field(default_factory=lambda: ["muse-spark", "muse-spark-open"])
    attacker: str | None = "muse-spark"
    triage: str | None = None     # e.g. "muse-glimmer"
    explainer: str | None = None  # e.g. "muse-spark"
    calibration: str | None = None
    enable_auto_merge: bool = False
    labels: dict[str, str] = field(default_factory=lambda: {"AUTO-MERGE": "0e8a16", "NEEDS REVIEW": "fbca04",
                                                             "LIKELY WRONG": "d73a4a"})

    @classmethod
    def load(cls, repo: str | Path) -> "KeelConfig":
        path = Path(repo) / ".keel.toml"
        cfg = cls()
        if not path.exists():
            return cfg
        data = tomllib.loads(path.read_text())
        data = data.get("keel", data)
        for k, v in data.items():
            if hasattr(cfg, k):
                setattr(cfg, k, v)
        cfg.validate()
        return cfg

    def validate(self) -> None:
        if self.method not in ("ltt", "noisy", "crc"):
            raise ValueError(f".keel.toml: method must be 'ltt', 'noisy' or 'crc', got {self.method!r}")
        if not 0 < self.alpha < 1:
            raise ValueError(".keel.toml: alpha must be in (0, 1)")
        if not 0 < self.delta < 1:
            raise ValueError(".keel.toml: delta must be in (0, 1)")
        if not 0 < self.beta < 1:
            raise ValueError(".keel.toml: beta must be in (0, 1)")
