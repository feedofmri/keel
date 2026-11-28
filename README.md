<p align="center">
  <img src="web/public/logo.svg" width="72" alt="Keel logo">
</p>

<h1 align="center">Keel</h1>
<p align="center"><b>Certified patch acceptance under imperfect test oracles.</b><br>
Distribution-free false-merge guarantees for LLM repair agents, even when the tests are wrong.</p>
<p align="center">
  <a href="https://keel.boraqs.com">keel.boraqs.com</a> ·
  <a href="https://keel.boraqs.com/guarantee">The guarantee</a> ·
  <a href="https://keel.boraqs.com/results">Research status</a> ·
  <a href="docs/thesis-gap1.md">Thesis workflow</a> ·
  <a href="#install-as-a-github-action">GitHub Action</a>
</p>

---

Keel is the code of an undergraduate thesis (final defence: June 2027). Repair agents now resolve real
repository issues, and teams want to merge their patches without reading every one. Distribution-free
risk control can certify a merge threshold, but every such certificate is computed against **test
labels**, and benchmark tests miss wrong patches: SWE-ABS reports that about 20% of patches that passed
SWE-bench Verified fail stronger tests.

The thesis asks how far imperfect tests inflate a certified false-merge guarantee, and repairs it:

| | What it bounds |
|---|---|
| Plain Learn-then-Test | P( FMR<sub>test</sub>(λ̂) ≤ α ) ≥ 1 − δ: wrong *by the tests* |
| Noise-corrected LTT (this thesis) | P( FMR<sub>true</sub>(λ̂) ≤ α ) ≥ 1 − δ₁ − δ₂: wrong *by human judgment* |

Every agent patch on SWE-bench Verified gets up to three labels (the **oracle ladder**): the original
tests, SWE-ABS strengthened tests, and a human audit of a random sample. A wrong patch either fails the
tests or passes them while being wrong, so FMR<sub>true</sub>(λ) ≤ P(tests fail | s ≤ λ) + ε(λ). The first term is
bounded on the calibration split, ε(λ) on an independent audit, each with an exact Clopper–Pearson
bound, and fixed-sequence testing on a grid fixed before calibration gives the guarantee.

**Research questions.** RQ1 inflation · RQ2 silent-failure signals · RQ3 correction and its cost ·
RQ4 audit economics · RQ5 transfer across agents (optional).

**Status (November 2026).** Engine and the three oracle pipelines are implemented and tested. Oracle 1
is done for OpenHands + GPT-5 (499 of 500 patches, 359 resolved, matching the submission). The Oracle 2
Docker image is built but not yet run; the human audit has not started. The QuixBugs pilot on the
results page checks the pipeline only: it has no silent failures.

Keel also runs as a **GitHub Action and platform**: it repairs a failing test and labels the fix
AUTO-MERGE or NEEDS REVIEW (plus LIKELY WRONG). It never auto-merges in a repository unless that
repository has a calibration of its own, because a guarantee measured on a benchmark does not carry
over.

<p align="center">
  <a href="https://www.youtube.com/watch?v=I77PAVkJDCI">
    <img src="https://img.youtube.com/vi/I77PAVkJDCI/maxresdefault.jpg" width="560" alt="Keel demo video">
  </a>
  <br>
  <sub>Demo of the GitHub Action, recorded before the thesis method was added.</sub>
</p>

## The guarantee

Calibration data: *n* held-out bugs, each with the risk score *sᵢ* of Keel's selected patch and a label
*wrongᵢ* from **hidden tests the agent never saw**. Keel auto-merges when *s ≤ λ̂*.

* **CRC (legacy):** λ̂ = max{λ : (Σᵢ wrongᵢ·1[sᵢ ≤ λ] + 1)/(n + 1) ≤ α}. Then
  **E[1{auto-merged and wrong}] ≤ α**: on average, at most α of *all bugs* get a wrong patch
  auto-merged (Angelopoulos et al., *Conformal Risk Control*, 2022). This is a bound per bug, not
  per merge: when few patches are merged, the share of merged patches that are wrong can exceed α.
* **LTT (default):** each threshold on a grid fixed before calibration (from the scorer's
  fit split) is tested with an exact binomial test, and the family-wise error is controlled with
  **fixed-sequence testing** (most conservative threshold first, stop at the first failure). Then
  **with probability ≥ 1 − δ, at most α of auto-merged patches are wrong** (the false-merge rate;
  Angelopoulos et al., *Learn then Test*, 2021). Bonferroni is kept as `ltt_bonferroni` for comparison;
  it needs about twice as many calibration bugs (49 instead of 22 error-free merges at α = δ = 10%).
* **Three tiers:** merge / review / reject. The reject threshold is certified jointly (δ split in half):
  at most β (`beta` in `.keel.toml`, default 10%) of the patches Keel marks *likely wrong* are actually
  correct. The pull-request label stays AUTO-MERGE / NEEDS REVIEW; likely-wrong patches say so in the PR.

"Wrong" means failing the held-out tests. Tests can miss wrong patches, so these guarantees are only
as good as the tests. `keel/conformal_noisy.py` implements a noise-corrected LTT that also bounds the
*true* false-merge rate using a small human audit (see [the thesis workflow](docs/thesis-gap1.md)).

* **Noise-corrected (`method = "noisy"`):** U₁ + U₂ ≤ α as above, from a calibration that carries an
  independent human-audited split. Variant A calibrates on the original tests, variant B on strengthened
  tests.

Assumptions are stated in every PR. Calibration and deployment bugs must be exchangeable, so Keel
fingerprints its models, prompts and scorer and refuses to auto-merge on a stale calibration. A
calibration also records its **scope**: one built on a benchmark or another project never auto-merges
in a repository (build one with `keel calibrate --repo owner/name`). With no calibration, Keel never
auto-merges.

`tests/test_conformal.py` and `tests/test_thesis.py` check the guarantees by simulation on every CI run.

## The Keel platform

At [keel.boraqs.com/app](https://keel.boraqs.com/app/), sign in with GitHub, pick a repository and
set a risk level. Keel stores your model keys as encrypted repository secrets and opens one setup
pull request. After you merge it, every run shows up on the repository's dashboard. The platform labels
fixes from the first run and merges nothing until the repository has its own calibration. The code is in
[`platform/`](platform/) (Node.js, Fastify, PostgreSQL), and deployment is described in
[`docs/cpanel-setup.md`](docs/cpanel-setup.md). The web app is React in [`web/`](web/); the GitHub Pages
copy is the same build in demo mode with sample data.

## Quick start (local)

```bash
pip install git+https://github.com/feedofmri/keel
keel doctor                      # which Meta model endpoints are configured
keel repair --repo path/to/repo  # discover failing tests, repair, print the PR body
```

Offline demo with canned model responses (no API keys):

```bash
keel repair --repo examples/demo_repo --cache "" \
  --models scripted:muse-spark:examples/responses/muse-spark.json,scripted:muse-spark-open:examples/responses/muse-spark-open.json \
  --attacker scripted:attacker:examples/responses/attacker.json
```

## Install as a GitHub Action

Copy [`examples/workflows/keel.yml`](examples/workflows/keel.yml) to `.github/workflows/keel.yml`
and add your model keys as repository secrets. Keel runs when CI fails, or when someone with write
access comments `/keel fix`. Configure it with [`.keel.toml`](examples/keel-demo/.keel.toml).
Secrets are scrubbed from the environment of any code a model wrote, and edits to tests or CI are
hard-blocked.

## Evaluation

```bash
keel eval quixbugs  --models muse-spark,muse-spark-open --k 5    # 40 programs, visible/hidden split
keel eval swebench  --n 100 --stage all                          # SWE-bench Lite, official harness
keel eval analyze   results/quixbugs/records.jsonl --out web/public/data/results.json
keel calibrate      results/quixbugs/records.jsonl --out calibration.json
```

Thesis experiments (certified acceptance under imperfect test oracles) use published agent patches,
strengthened tests and a human audit; the full step-by-step workflow is in
[`docs/thesis-gap1.md`](docs/thesis-gap1.md):

```bash
keel eval instances    --out results/verified.jsonl
keel eval fetch        <submission> --instances results/verified.jsonl --out data/submissions   # Oracle 1 input
keel eval submission   data/submissions/<submission> --instances results/verified.jsonl --out-dir results/agents
keel eval abs-docker-build                                                                     # Oracle 2 image, once
keel eval abs-run      --docker --models <submission> --run-id full                              # Oracle 2 (Docker)
keel eval abs-labels   results/agents/<submission>.jsonl --results-dir results/sweabs --run-id full
keel eval audit-export results/agents/<submission>.jsonl --instances results/verified.jsonl --out results/audit
keel eval audit-status --audit results/audit                                                     # Oracle 3
keel eval audit-import results/agents/<submission>.jsonl --audit results/audit
keel eval labels-status results/agents/<submission>.jsonl
keel eval thesis       results/agents/<submission>.jsonl --out-dir results/thesis
```

Both benchmarks also run from the Actions tab (`Benchmark – QuixBugs`, `Benchmark – SWE-bench Lite`).
Results feed the [results page](https://feedofmri.github.io/keel/results). It compares Keel with
merging whenever tests pass, with model self-confidence ≥ 1−α, and with Keel's own score without
calibration. It also shows per-model cost and feature ablations.

**Protocol.** Keel only sees half of the failing tests. A patch is *correct* iff it passes all hidden
tests (for SWE-bench: every FAIL_TO_PASS and PASS_TO_PASS test, in the official Docker harness). For
QuixBugs, a check confirms that the reference fix passes and the buggy program fails the hidden tests for
all 40 programs. Bugs are split into fit / calibration / test sets, repeated over 200 random splits.

## Tests

```bash
pytest -q && ruff check keel tests                           # engine and Action (includes the run-report contract)
cd platform && TEST_DATABASE_URL=postgres://… npm test       # API, plus end to end against a fake GitHub
E2E_BROWSER=1 TEST_DATABASE_URL=postgres://… npx vitest run test/browser.e2e.test.ts   # live web build in Chromium
cd web && npm run build                                      # typecheck and build the web app
```

CI runs all of them, on PostgreSQL 12 and 16.

## Repository map

| Path | What |
|------|------|
| `keel/pipeline.py` | Baseline → generate → attack → evaluate → score → decide |
| `keel/generators/` | OpenAI-compatible client with Meta model profiles; scripted generator |
| `keel/attack.py` | Adversarial test generation |
| `keel/features.py`, `keel/scoring.py` | Code-aware features, gates, nonconformity score |
| `keel/conformal.py`, `keel/conformal_noisy.py`, `keel/calibration.py` | Fixed-sequence LTT, three tiers, noise-corrected LTT, CRC (legacy); calibration artefact with scope and audit split |
| `keel/github/` | The GitHub Action entry point |
| `keel/eval/` | Thesis pipeline (fetch, submissions, SWE-ABS, audit, experiments, figures), QuixBugs and SWE-bench adapters, simulation |
| `docker/oracle2/` | Docker image for the SWE-ABS harness (Oracle 2) |
| `docs/thesis-gap1.md`, `docs/experiment-log.md` | Thesis workflow, and the dated log of every run |
| `docs/history/` | The hackathon record this project started from |
| `web/` | The web app (React): public pages, sign-in, and the app screens |
| `platform/` | The Keel platform API (Node.js, Fastify, PostgreSQL), which also serves `web/` |
| `examples/` | Demo repo, canned responses, workflow, live-demo template |

## License

MIT. QuixBugs and SWE-bench are downloaded at run time under their own MIT licenses and are not
redistributed.
