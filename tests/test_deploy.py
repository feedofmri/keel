"""Deployment rules added on top of the thesis engine: scope guard, noisy method in the pipeline, config."""

import pytest

from keel import conformal
from keel.calibration import Calibration
from keel.config import KeelConfig
from keel.pipeline import Pipeline
from keel.scoring import Scorer
from keel.types import AUTO_MERGE, NEEDS_REVIEW, Candidate, CandidateEvaluation


def _ev(score):
    return CandidateEvaluation(candidate=Candidate("c", "g", 0, ""), applied=True, score=score)


def _cal(**kw):
    base = dict(scorer=Scorer(), scores=[0.05] * 80 + [0.9] * 40, wrong=[False] * 80 + [True] * 40,
                fingerprint="", grid=[0.05, 0.9])
    base.update(kw)
    return Calibration(**base)


def test_benchmark_calibration_never_merges_in_a_repository():
    cal = _cal()  # scope "benchmark"
    d = Pipeline([], calibration=cal, repo="acme/shop", log=lambda m: None).decide(_ev(0.05))
    assert d.label == NEEDS_REVIEW and d.guarantee == conformal.NO_REPO_CALIBRATION
    # the same calibration still works locally (no repository) and in its own repository
    assert Pipeline([], calibration=cal, log=lambda m: None).decide(_ev(0.05)).label == AUTO_MERGE
    own = _cal(scope="repo:acme/shop")
    d = Pipeline([], calibration=own, repo="acme/shop", log=lambda m: None).decide(_ev(0.05))
    assert d.label == AUTO_MERGE and d.certified and "Tests can miss" in d.guarantee


def test_noisy_method_uses_the_audit_and_says_so():
    cal = _cal(scope="repo:o/r", audit_scores=[0.05] * 150, audit_missed=[False] * 150)
    d = Pipeline([], calibration=cal, method="noisy", repo="o/r", log=lambda m: None).decide(_ev(0.05))
    assert d.label == AUTO_MERGE and d.n_audit == 150 and "human judgment" in d.guarantee
    no_audit = _cal(scope="repo:o/r")
    d = Pipeline([], calibration=no_audit, method="noisy", repo="o/r", log=lambda m: None).decide(_ev(0.05))
    assert d.label == NEEDS_REVIEW and any("human-audited" in r for r in d.reasons)


def test_not_certified_says_so():
    cal = _cal(scores=[0.05] * 5, wrong=[False] * 5, scope="repo:o/r")
    d = Pipeline([], calibration=cal, repo="o/r", log=lambda m: None).decide(_ev(0.05))
    assert d.label == NEEDS_REVIEW and not d.certified and d.guarantee.startswith("No threshold could be certified")


def test_calibration_round_trip_keeps_new_fields_and_ignores_unknown(tmp_path):
    import json
    cal = _cal(scope="repo:o/r", audit_scores=[0.1], audit_missed=[True], oracle="abs", kappa=0.7)
    cal.save(tmp_path / "c.json")
    d = json.loads((tmp_path / "c.json").read_text())
    d["future_field"] = 1
    (tmp_path / "c.json").write_text(json.dumps(d))
    back = Calibration.load(tmp_path / "c.json")
    assert (back.scope, back.oracle, back.n_audit, back.kappa) == ("repo:o/r", "abs", 1, 0.7)


def test_config_defaults_and_validation():
    cfg = KeelConfig()
    assert cfg.method == "ltt" and "LIKELY WRONG" in cfg.labels
    cfg.method = "noisy"
    cfg.validate()
    cfg.method = "bonferroni"
    with pytest.raises(ValueError):
        cfg.validate()
