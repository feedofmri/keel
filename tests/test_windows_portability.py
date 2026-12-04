"""Regressions for running Keel on Windows: shell quoting, text encoding and line endings."""

import io
import subprocess
import sys

import pytest

from keel.cli import _utf8_output
from keel.edits import Edit, apply_edits
from keel.github.action import _summary
from keel.sandbox import Workspace
from keel.testing import quote_arg, run_tests
from keel.types import DEFAULT_TEST_COMMAND

NON_ASCII = "# caf\u00e9 \u2014 \u0101 \U0001f7e1"


def test_runs_tests_when_paths_contain_spaces(tmp_path, monkeypatch):
    repo = tmp_path / "a repo with spaces"
    repo.mkdir()
    (repo / "test_x.py").write_text(
        "import pytest\n\n@pytest.mark.parametrize('v', ['a b', 'c&d'])\ndef test_v(v):\n    assert v\n",
        encoding="utf-8")
    temp = tmp_path / "temp dir"
    temp.mkdir()
    monkeypatch.setattr("tempfile.tempdir", str(temp))  # the junit report path gets a space too
    whole = run_tests(repo, [], DEFAULT_TEST_COMMAND)
    assert len(whole.results) == 2 and all(whole.results.values()), whole.output
    one = run_tests(repo, ["test_x.py::test_v[c&d]"], DEFAULT_TEST_COMMAND)
    assert one.results == {"test_x.py::test_v[c&d]": True}, one.output


@pytest.mark.parametrize("arg", ["plain", r"C:\Program Files\py\python.exe", "t.py::test_v[a b]",
                                 "t.py::test_v[a&b|c>d]", 'say "a&b"', "trailing slash \\"])
def test_quoted_argument_reaches_the_program_unchanged(arg, tmp_path):
    script = tmp_path / "echo.py"
    script.write_text("import sys; sys.stdout.buffer.write(sys.argv[1].encode())", encoding="utf-8")
    cmd = f"{quote_arg(sys.executable)} {quote_arg(str(script))} {quote_arg(arg)}"
    out = subprocess.run(cmd, shell=True, capture_output=True, check=True).stdout
    assert out.decode() == arg


@pytest.mark.parametrize("eol", ["\n", "\r\n"])
@pytest.mark.parametrize("autocrlf", ["true", "false"])
def test_patch_keeps_encoding_and_line_endings(tmp_path, monkeypatch, eol, autocrlf):
    monkeypatch.setenv("GIT_CONFIG_COUNT", "1")
    monkeypatch.setenv("GIT_CONFIG_KEY_0", "core.autocrlf")
    monkeypatch.setenv("GIT_CONFIG_VALUE_0", autocrlf)
    (tmp_path / "m.py").write_bytes(eol.join([NON_ASCII, "X = 1", "Y = 2", ""]).encode("utf-8"))
    with Workspace(tmp_path) as ws:
        apply_edits(ws.root, [Edit("m.py", "X = 1\n", "X = 10\n")])
        diff = ws.diff()
        changed = [ln for ln in diff.split("\n") if ln.startswith(("+", "-")) and not ln.startswith(("+++", "---"))]
        assert [ln.rstrip("\r") for ln in changed] == ["-X = 1", "+X = 10"]
        ws.reset()
        ok, err = ws.apply_diff(diff)
        assert ok, err
        text = (ws.root / "m.py").read_bytes().decode("utf-8")
        assert text.splitlines() == [NON_ASCII, "X = 10", "Y = 2"]


def test_cli_output_survives_a_legacy_code_page(monkeypatch):
    raw = io.BytesIO()
    monkeypatch.setattr(sys, "stdout", io.TextIOWrapper(raw, encoding="cp1252"))
    _utf8_output()
    print(NON_ASCII, flush=True)
    assert raw.getvalue().decode("utf-8").strip() == NON_ASCII


def test_job_summary_is_written_as_utf8(tmp_path, monkeypatch):
    summary = tmp_path / "summary.md"
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    _summary(NON_ASCII)
    assert summary.read_text(encoding="utf-8").strip() == NON_ASCII
