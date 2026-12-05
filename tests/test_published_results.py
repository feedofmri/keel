"""The figures the product publishes must be what the code produces from the recorded benchmark run."""

import json
from pathlib import Path

import pytest

from keel.calibration import Calibration
from keel.eval import records as rec_io
from keel.eval.examples import build
from keel.eval.runner import fit_scorer, slider_data
from keel.scoring import PRIOR_WEIGHTS, Scorer

ROOT = Path(__file__).resolve().parents[1]
RECORDS = rec_io.load(ROOT / "results/quixbugs/records.jsonl")


def published(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def test_results_page_matches_the_recorded_run():
    results = published("web/public/data/results.json")
    assert results["simulated"] is False and not any(r.get("simulated") for r in RECORDS)
    assert results["n_bugs"] == len(RECORDS)
    want, got = slider_data(RECORDS), results["slider"]
    for part in ("cal", "test"):
        assert len(got[part]) == len(want[part])
        for a, b in zip(got[part], want[part]):
            assert a == pytest.approx(b, abs=2e-6)


def test_shared_calibration_scores_come_from_the_recorded_run():
    cal = Calibration.load(ROOT / "results/quixbugs/calibration.json")
    assert not cal.simulated
    by_task = {r["task_id"]: r for r in RECORDS}
    for task, score, wrong in zip(cal.task_ids, cal.scores, cal.wrong):
        scored = [(cal.scorer.score(c["features"], c["gates"]), c["wrong"]) for c in by_task[task]["candidates"]]
        assert score == pytest.approx(min(s for s, _ in scored))
        assert (score, wrong) in [(pytest.approx(s), w) for s, w in scored]


def test_website_diagrams_match_the_recorded_run():
    want = build(RECORDS, Calibration.load(ROOT / "results/quixbugs/calibration.json"))
    assert published("web/src/data/benchmark-examples.json") == want


def test_nothing_to_fit_keeps_the_hand_set_weights():
    scorer = fit_scorer(RECORDS)  # every patch that passed the gates was correct
    assert not scorer.fitted
    assert dict(zip(scorer.feature_names, scorer.weights))["attack_survival"] == PRIOR_WEIGHTS["attack_survival"]
    scores = {round(scorer.score(c["features"], c["gates"]), 6) for r in RECORDS for c in r["candidates"]
              if not c["gates"]}
    assert len(scores) > 10, "the risk score must depend on the evidence"


def test_unmeasured_signals_are_not_evidence():
    feats = {"has_logprob": 0.0, "mean_logprob": 0.0, "min_logprob": 0.0, "n_cross_model": 0.0,
             "cross_model_agreement": 0.0, "n_attack_tests": 0.0, "attack_survival": 0.5,
             "has_self_confidence": 0.0, "self_confidence": 0.5}
    contributions = Scorer().contributions(feats)
    for name in ("mean_logprob", "min_logprob", "cross_model_agreement", "attack_survival", "self_confidence"):
        assert contributions[name] == 0.0


def test_pr_body_says_none_when_no_threshold_is_certified():
    from keel import conformal
    from keel.report import pr_body
    from keel.types import BugTask, Decision, RepairReport

    d = Decision(label="NEEDS_REVIEW", alpha=0.1, method="ltt", threshold=conformal.NEVER, score=0.2,
                 candidate_id=None, reasons=[], guarantee="")
    task = BugTask(task_id="t", repo_path=".", failing_tests=[])
    body = pr_body(RepairReport(task=task, evaluations=[], selected=None, decision=d))
    assert "threshold **none**" in body and "-1.000" not in body
