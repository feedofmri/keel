"""An empty model reply says why, and one cut off by the token limit gets a second chance."""

import json

from keel.attack import ATTACK_MAX_TOKENS, build_attack_suite
from keel.generators.base import Completion
from keel.generators.openai_compat import ModelProfile, OpenAICompatGenerator
from keel.pipeline import GeneratorSpec, Pipeline
from keel.types import BugTask

TESTS = "```python\ndef test_attack_1():\n    assert True\n```"


def exhausted(cost=0.03):
    """What a reasoning model returns when hidden reasoning uses up the whole limit."""
    return Completion(text="", finish_reason="length", prompt_tokens=900, completion_tokens=16384,
                      reasoning_tokens=16384, cost_usd=cost)


class Replies:
    name = "fake"

    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls = []

    def complete(self, messages, **kwargs):
        self.calls.append(kwargs)
        return [self.replies.pop(0)]


def attack(tmp_path, generator):
    logs: list[str] = []
    task = BugTask(task_id="t", repo_path=str(tmp_path), failing_tests=["tests/test_a.py::test_a"])
    suite = build_attack_suite(task, tmp_path, ["diff"], generator, log=logs.append)
    return suite, "\n".join(logs)


def test_cut_off_reply_is_retried_with_low_effort(tmp_path):
    gen = Replies(exhausted(), Completion(text=TESTS, finish_reason="stop", cost_usd=0.01))
    suite, log = attack(tmp_path, gen)
    assert len(suite.test_ids) == 1
    assert suite.cost_usd == 0.04
    assert "reasoning_effort" not in gen.calls[0]
    assert gen.calls[1]["reasoning_effort"] == "low"
    assert "the reply was empty (finish_reason=length, tokens in/out/reasoning=900/16384/16384" in log
    assert f"max_tokens={ATTACK_MAX_TOKENS}" in log


def test_only_one_retry(tmp_path):
    gen = Replies(exhausted(), exhausted())
    suite, log = attack(tmp_path, gen)
    assert suite is None and len(gen.calls) == 2
    assert "giving up" in log


def test_empty_reply_for_another_reason_is_not_retried(tmp_path):
    gen = Replies(Completion(text="", finish_reason="content_filter"))
    suite, log = attack(tmp_path, gen)
    assert suite is None and len(gen.calls) == 1
    assert "finish_reason=content_filter" in log


def test_failed_retry_call_is_reported(tmp_path):
    gen = Replies(exhausted(), Completion(text="", error="400 unknown parameter reasoning_effort"))
    suite, log = attack(tmp_path, gen)
    assert suite is None
    assert "the model call failed (400 unknown parameter reasoning_effort)" in log


def test_finish_reason_and_tokens_are_read_and_effort_is_sent(monkeypatch):
    profile = ModelProfile("muse-spark", "https://api.example/v1", "k", "muse-spark-1.3",
                           extra_body={"reasoning_effort": "high"})
    gen = OpenAICompatGenerator(profile, cache_dir=None)
    bodies = []
    response = {"choices": [{"message": {"content": None}, "finish_reason": "length"}],
                "usage": {"prompt_tokens": 7, "completion_tokens": 50,
                          "completion_tokens_details": {"reasoning_tokens": 50}}}
    monkeypatch.setattr(gen, "_post", lambda body: bodies.append(body) or json.loads(json.dumps(response)))
    reply = gen.complete([], max_tokens=50)[0]
    gen.complete([], max_tokens=50, reasoning_effort="low")
    assert reply.text == ""
    assert reply.describe() == "finish_reason=length, tokens in/out/reasoning=7/50/50"
    assert [b["reasoning_effort"] for b in bodies] == ["high", "low"]


def test_empty_patch_reply_says_why(demo_repo):
    logs: list[str] = []
    # the retry is cut off too
    pipe = Pipeline([GeneratorSpec(Replies(exhausted(), exhausted()), k=1)], log=logs.append)
    cand = pipe.generate(BugTask(task_id="t", repo_path=str(demo_repo)))[0]
    assert cand.error.startswith("empty reply (finish_reason=length")
    assert any("generate: fake-0: empty reply" in m for m in logs)


class Sampler:
    """Hands out prepared batches, remembering how each call was made."""
    name = "fake"

    def __init__(self, *batches):
        self.batches = list(batches)
        self.calls = []

    def complete(self, messages, n=1, **kwargs):
        self.calls.append({"n": n, **kwargs})
        return self.batches.pop(0)


def test_patch_samples_cut_off_by_the_limit_are_retried_once_with_low_effort(demo_repo):
    good = Completion(text="no edit here", finish_reason="stop", cost_usd=0.01)
    gen = Sampler([good, exhausted(0.03), good, exhausted(0.03)],
                  [Completion(text="still no edit", finish_reason="stop", cost_usd=0.02) for _ in range(2)])
    logs: list[str] = []
    cands = Pipeline([GeneratorSpec(gen, k=4)], log=logs.append).generate(
        BugTask(task_id="t", repo_path=str(demo_repo)))
    assert len(gen.calls) == 2
    assert "reasoning_effort" not in gen.calls[0] and "max_tokens" not in gen.calls[0]
    assert gen.calls[1]["n"] == 2 and gen.calls[1]["reasoning_effort"] == "low"
    assert gen.calls[1]["max_tokens"] == ATTACK_MAX_TOKENS
    assert gen.calls[1]["seed"] != gen.calls[0]["seed"]
    assert "2/4 replies were cut off by the token limit" in "\n".join(logs)
    # the retried samples replace the empty ones, and the discarded replies stay in the cost
    assert [c.raw_response for c in cands] == ["no edit here", "still no edit", "no edit here", "still no edit"]
    assert round(cands[1].cost_usd, 2) == 0.05


def test_patch_generation_does_not_retry_when_nothing_was_cut_off(demo_repo):
    gen = Sampler([Completion(text="x", finish_reason="stop"), Completion(text="", finish_reason="content_filter")])
    Pipeline([GeneratorSpec(gen, k=2)], log=lambda m: None).generate(BugTask(task_id="t", repo_path=str(demo_repo)))
    assert len(gen.calls) == 1
