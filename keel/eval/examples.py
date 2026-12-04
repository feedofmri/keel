"""The benchmark bugs the website's diagrams show, taken from the recorded run so no figure is typed by hand."""

from __future__ import annotations

from .. import explain
from ..calibration import Calibration
from ..types import Candidate, CandidateEvaluation

ALPHA = 0.2
TASKS = {"merged": "quixbugs/detect_cycle", "attacked": "quixbugs/shortest_paths", "review": "quixbugs/wrap"}


def build(records: list[dict], cal: Calibration) -> dict:
    by_task = {r["task_id"]: r for r in records}
    threshold = cal.threshold(ALPHA)
    out: dict = {"alpha": ALPHA, "threshold": threshold, "calibration_n": cal.n}
    for role, task in TASKS.items():
        r = by_task[task]
        out[role] = {
            "task": task, "failing_tests": len(r["failing_tests"]), "attack_tests": r["n_attack_tests"],
            "candidates": [{"id": c["candidate_id"], "score": round(cal.scorer.score(c["features"], c["gates"]), 4),
                            "gates": c["gates"],
                            "attack_survival": c["features"]["attack_survival"] if c["features"]["n_attack_tests"]
                            else None} for c in r["candidates"]],
        }
    merged = by_task[TASKS["merged"]]["candidates"]
    best = min(merged, key=lambda c: (cal.scorer.score(c["features"], c["gates"]), c["candidate_id"]))
    f = best["features"]
    ev = CandidateEvaluation(candidate=Candidate(best["candidate_id"], best["generator"], 0, "",
                                                 self_confidence=f["self_confidence"]),
                             applied=True, features=f, gate_failures=best["gates"],
                             contributions=cal.scorer.contributions(f))
    out["merged"].update(selected=best["candidate_id"], reasons=explain.reasons(ev))
    # The diagrams say which of these two merges. If a new run changes that, choose other bugs.
    lowest = {role: min(c["score"] for c in out[role]["candidates"]) for role in ("merged", "review")}
    if not lowest["merged"] <= threshold < lowest["review"]:
        raise ValueError(f"the example bugs no longer fall on either side of the threshold: {lowest}, {threshold}")
    return out
