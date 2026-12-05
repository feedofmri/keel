from datetime import datetime, timezone

import pytest

from keel.github.action import (claim_failure, fix_branch, hold_if_reverted, parse_event, patched_files,
                                turn_on_auto_merge)
from keel.github.api import GitHub
from keel.github.platform import payload
from keel.types import (AUTO_MERGE, NEEDS_REVIEW, BugTask, Candidate, CandidateEvaluation, Decision,
                        RepairReport)


class FakeGH:
    def __init__(self, perm="write"):
        self.perm = perm

    def permission(self, user):
        return self.perm

    def pull(self, n):
        return {"head": {"ref": "feature-x"}}


def test_workflow_run_failure_triggers():
    t = parse_event("workflow_run", {"workflow_run": {"conclusion": "failure", "head_branch": "main", "name": "CI",
                                                      "pull_requests": []}}, None, "main")
    assert t.should_run and t.base_branch == "main"


def test_workflow_run_success_ignored():
    assert not parse_event("workflow_run", {"workflow_run": {"conclusion": "success"}}, None, "main").should_run


def test_keel_branches_do_not_recurse():
    ev = {"workflow_run": {"conclusion": "failure", "head_branch": "keel/fix-1"}}
    assert not parse_event("workflow_run", ev, None, "main").should_run


def test_comment_requires_write_access():
    ev = {"comment": {"body": "/keel fix please", "user": {"login": "stranger"}}, "issue": {"number": 3}}
    assert not parse_event("issue_comment", ev, FakeGH("read"), "main").should_run
    t = parse_event("issue_comment", ev, FakeGH("write"), "main")
    assert t.should_run and t.issue_number == 3


def test_comment_on_pr_targets_pr_branch():
    ev = {"comment": {"body": "/keel fix", "user": {"login": "me"}}, "issue": {"number": 7, "pull_request": {}}}
    assert parse_event("issue_comment", ev, FakeGH(), "main").base_branch == "feature-x"


def test_other_comments_ignored():
    ev = {"comment": {"body": "looks good", "user": {"login": "me"}}, "issue": {"number": 1}}
    assert not parse_event("issue_comment", ev, FakeGH(), "main").should_run


def test_fix_branch_is_unique_per_attempt():
    assert fix_branch({"GITHUB_RUN_ID": "42"}) == "keel/fix-42"
    assert fix_branch({"GITHUB_RUN_ID": "42", "GITHUB_RUN_ATTEMPT": "1"}) == "keel/fix-42"
    # a re-run keeps the run ID; its branch must not collide with the first attempt's
    assert fix_branch({"GITHUB_RUN_ID": "42", "GITHUB_RUN_ATTEMPT": "2"}) == "keel/fix-42-2"
    assert fix_branch({}) == "keel/fix-local"


DIFF = "diff --git a/shop/pricing.py b/shop/pricing.py\n--- a/shop/pricing.py\n+++ b/shop/pricing.py\n@@ -1 +1 @@\n-a\n+b\n"


def _report(label=AUTO_MERGE, failing=("t::a",)):
    c = Candidate(candidate_id="m-0", generator="m", sample_index=0, diff=DIFF)
    ev = CandidateEvaluation(candidate=c, applied=True)
    d = Decision(label=label, alpha=0.2, method="ltt", threshold=0.9, score=0.0, candidate_id="m-0",
                 reasons=["scored low"], guarantee="g")
    task = BugTask(task_id="r@main", repo_path=".", test_command="x")
    task.failing_tests = list(failing)
    return RepairReport(task=task, evaluations=[ev], selected=ev, decision=d)


class History:
    def __init__(self, messages, files=("shop/pricing.py",), error=False):
        self.messages, self.files, self.error = messages, list(files), error

    def commits(self, sha):
        if self.error:
            raise RuntimeError("boom")
        return [{"sha": f"{i}abcdefabc", "commit": {"message": m}} for i, m in enumerate(self.messages)]

    def commit_files(self, sha):
        return self.files


def test_patched_files():
    assert patched_files(DIFF) == {"shop/pricing.py"}


@pytest.mark.parametrize("message", [
    'Revert "[AUTO-MERGE] Keel fix for 1 failing test(s)"',
    'Revert "[AUTO-MERGE] Keel fix for 1 failing test(s)" (#3)',
    'Revert "Keel: fix tests/test_pricing.py::test_total"\n\nThis reverts commit abc.',
    "Merge pull request #3 from me/revert-2-keel/fix-47\n\nRevert",
])
def test_a_reverted_fix_is_not_merged_again(message):
    r = _report()
    hold_if_reverted(r, History(["Simplify total", message]), "head")
    assert r.decision.label == NEEDS_REVIEW and "reverted recently" in r.decision.reasons[0]


@pytest.mark.parametrize("history", [
    History(["Simplify total", 'Revert "Add a banner"', "Keel: fix t::a"]),
    History(['Revert "Keel: fix t::b"'], files=["other.py"]),
])
def test_unrelated_reverts_do_not_hold_a_fix(history):
    r = _report()
    hold_if_reverted(r, history, "head")
    assert r.decision.label == AUTO_MERGE


def test_unreadable_history_holds_the_fix():
    r = _report()
    hold_if_reverted(r, History([], error=True), "head")
    assert r.decision.label == NEEDS_REVIEW


def test_failure_on_a_revert_branch_is_left_alone():
    ev = {"workflow_run": {"conclusion": "failure", "head_branch": "revert-2-keel/fix-47"}}
    assert not parse_event("workflow_run", ev, None, "main").should_run


class Refs:
    def __init__(self, error=False):
        self.refs, self.error = set(), error

    def claim(self, ref, sha):
        if self.error:
            raise RuntimeError("403")
        new = ref not in self.refs
        self.refs.add(ref)
        return new


def test_one_failing_commit_is_repaired_once():
    gh = Refs()
    run = {"head_sha": "abc", "head_branch": "feature", "run_attempt": 1}
    push, pr = {"workflow_run": {**run, "event": "push"}}, {"workflow_run": {**run, "event": "pull_request"}}
    assert claim_failure("workflow_run", push, gh, {})
    assert not claim_failure("workflow_run", pr, gh, {})
    # asking again on purpose still works
    assert claim_failure("workflow_run", pr, gh, {"GITHUB_RUN_ATTEMPT": "2"})
    assert claim_failure("workflow_run", {"workflow_run": {**run, "run_attempt": 2}}, gh, {})
    assert claim_failure("workflow_run", {"workflow_run": {**run, "head_branch": "other"}}, gh, {})
    assert claim_failure("workflow_dispatch", {}, gh, {})
    assert claim_failure("workflow_run", push, Refs(error=True), {})


def _github(response):
    gh = GitHub("t", "o/r")
    gh._req = lambda *a, **k: response
    return gh


def test_refused_auto_merge_is_an_error():
    with pytest.raises(RuntimeError, match="clean status"):
        _github({"data": None, "errors": [{"message": "Pull request is in clean status"}]}).enable_auto_merge("id")
    _github({"data": {"enablePullRequestAutoMerge": {}}}).enable_auto_merge("id")


def test_refused_auto_merge_is_told_to_the_maintainer():
    said = []
    gh = _github({"errors": [{"message": "Auto merge is not allowed for this repository"}]})
    gh.comment = lambda n, body: said.append((n, body))
    r = _report()
    turn_on_auto_merge(r, gh, {"node_id": "id", "number": 7})
    assert said[0][0] == 7 and "not allowed" in said[0][1]
    assert "could not be turned on" in r.decision.reasons[-1]


def test_nothing_to_fix_is_reported_without_a_decision():
    now = datetime.now(timezone.utc)
    assert payload(_report(failing=()), "workflow_dispatch", None, now)["decision"] is None
    assert payload(_report(), "workflow_run", 1, now)["decision"] == AUTO_MERGE
