"""Calibration artefact: the fitted scorer plus held-out (score, wrong) pairs.

Thresholds are recomputed on demand for any alpha, which is what the risk slider needs.
A fingerprint of the models, prompts and scorer is stored; a pipeline whose fingerprint
differs must not use this calibration to auto-merge (exchangeability would be broken).
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path

from . import conformal
from .context import ATTACK_SYSTEM, REPAIR_SYSTEM
from .scoring import SCORER_VERSION, Scorer

PROMPT_VERSION = hashlib.sha256((REPAIR_SYSTEM + ATTACK_SYSTEM).encode()).hexdigest()[:12]


def fingerprint(generators: dict[str, str], k: int, attack: bool, triage: bool = False) -> str:
    """generators: name -> model id."""
    payload = json.dumps({"gen": sorted(generators.items()), "k": k, "attack": attack, "triage": triage,
                          "prompt": PROMPT_VERSION, "scorer": SCORER_VERSION}, sort_keys=True)
    return hashlib.sha256(payload.encode()).hexdigest()[:16]


@dataclass
class Calibration:
    scorer: Scorer
    scores: list[float]
    wrong: list[bool]
    fingerprint: str
    source: str = ""          # e.g. "quixbugs", "swebench-lite", "simulated"
    simulated: bool = False
    notes: str = ""
    task_ids: list[str] = field(default_factory=list)
    # LTT threshold grid, fixed before calibration (from the fit split's scores). None = LTT_GRID.
    grid: list[float] | None = None
    # Where the guarantee applies: "benchmark" (never auto-merges in a repository) or "repo:<owner/name>".
    scope: str = "benchmark"
    # Labels the calibration used: "orig" (original tests, variant A) or "abs" (strengthened tests, variant B).
    oracle: str = "orig"
    # Independent human-audited split for the noise-corrected method: scores and 1{wrong but passed the oracle}.
    audit_scores: list[float] = field(default_factory=list)
    audit_missed: list[bool] = field(default_factory=list)
    kappa: float | None = None

    @property
    def n(self) -> int:
        return len(self.scores)

    @property
    def n_audit(self) -> int:
        return len(self.audit_scores)

    def applies_to(self, repo: str | None) -> bool:
        """May this calibration auto-merge in `repo`? None (local CLI, evaluation) means yes."""
        return repo is None or self.scope == f"repo:{repo}"

    def threshold(self, alpha: float, method: str = "crc", delta: float = 0.1) -> float:
        return conformal.threshold(method, self.scores, self.wrong, alpha, delta, self.grid)

    def tiers(self, alpha: float, beta: float = 0.1, method: str = "ltt", delta: float = 0.1) -> conformal.Tiers:
        """Merge / review / reject thresholds, calibrated jointly (see conformal.tier_thresholds)."""
        if method != "noisy":
            return conformal.tier_thresholds(self.scores, self.wrong, alpha, beta, delta, self.grid, method)
        # Noise-corrected merge threshold on half of delta (split again into delta1 = delta2 = delta / 4),
        # reject threshold on the other half, so both hold jointly with probability >= 1 - delta.
        from .conformal_noisy import noise_corrected_threshold
        if not self.audit_scores:
            raise ValueError("the noisy method needs a human-audited split (audit_scores) in the calibration file")
        merge = noise_corrected_threshold(self.scores, self.wrong, self.audit_scores, self.audit_missed,
                                          alpha, delta / 4, delta / 4, self.grid)
        above = [r for r in conformal.ltt_reject_certified(self.scores, self.wrong, beta, delta / 2, self.grid)
                 if r > merge]
        return conformal.Tiers(merge=merge, reject=min(above) if above else conformal.NO_REJECT)

    def to_dict(self) -> dict:
        d = asdict(self)
        d["scorer"] = self.scorer.to_dict()
        return d

    def save(self, path: str | Path) -> None:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(json.dumps(self.to_dict(), indent=1))

    @classmethod
    def load(cls, path: str | Path) -> "Calibration":
        d = json.loads(Path(path).read_text())
        d["scorer"] = Scorer.from_dict(d["scorer"])
        known = {f.name for f in fields(cls)}
        return cls(**{k: v for k, v in d.items() if k in known})
