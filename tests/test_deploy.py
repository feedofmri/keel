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


def test_cfbh_selects_low_scores_and_controls_fdr_on_clean_labels():
    import random
    rng = random.Random(5)

    def draw(n):
        out = []
        for _ in range(n):
            w = rng.random() < 0.4
            out.append((min(0.999, max(0.0, rng.gauss(0.6 if w else 0.25, 0.2))), w))
        return out

    alpha, fdrs = 0.2, []
    for _ in range(300):
        cal, test = draw(200), draw(100)
        sel = conformal.cfbh_select([s for s, _ in cal], [w for _, w in cal], [s for s, _ in test], alpha)
        k = sum(sel)
        fdrs.append(sum(1 for x, (_, w) in zip(sel, test) if x and w) / k if k else 0.0)
    assert sum(fdrs) / len(fdrs) <= alpha + 0.01
    assert conformal.cfbh_select([0.1], [False], [1.0], 0.5) == [False]  # gated patches are never selected
    assert conformal.conformal_pvalues([0.1, 0.2, 0.9], [False, True, True], [0.15, 0.95]) == [0.25, 0.75]


def test_abs_batches_cover_every_instance_and_labels_combine(tmp_path, monkeypatch):
    import argparse
    import json as js

    from keel.eval import abs_labels as ab
    from keel.eval import cli as ecli
    from keel.eval import records as rec_io

    ids = [f"repo__x-{i}" for i in range(7)]
    monkeypatch.setattr(ab, "check_layout", lambda root, models: {m: len(ids) for m in models})
    monkeypatch.setattr(ab, "ready_instances", lambda d: list(reversed(ids)))
    seen = []
    monkeypatch.setattr(ecli, "_abs_run_docker", lambda a, models, got: seen.append(got) or 0)
    for i in range(3):
        a = argparse.Namespace(models="m", models_root="x", instance_ids=None, pilot=None, batch=f"{i}/3", docker=True)
        assert ecli.cmd_abs_run(a) == 0
    assert sorted(x for b in seen for x in b) == sorted(ids) and len({x for b in seen for x in b}) == 7

    # two batch results combine into one set of labels
    res = tmp_path / "res" / "eval_agent"
    for run, data in (("batch-0", {"repo__x-0": {"pass": ["m"]}}), ("batch-1", {"repo__x-1": {"fail": ["m"]}})):
        (res / run).mkdir(parents=True)
        (res / run / "final_results.json").write_text(js.dumps(data))
    recs = [{"task_id": t, "dataset": "d", "candidates": [{"candidate_id": "m-0", "generator": "m", "wrong": False,
                                                          "gates": [], "features": {}, "labels": {"orig": False}}]}
            for t in ("repo__x-0", "repo__x-1")]
    path = tmp_path / "recs.jsonl"
    rec_io.save(path, recs)
    a = argparse.Namespace(records=str(path), results_dir=str(tmp_path / "res"), run_id="batch-0,batch-1",
                           final_results=None, sweabs_dir=None, workdir=None, key_map=None, no_monotone=False, out=None)
    assert ecli.cmd_abs_labels(a) == 0
    got = {r["task_id"]: r["candidates"][0]["labels"]["abs"] for r in rec_io.load(path)}
    assert got == {"repo__x-0": False, "repo__x-1": True}
