# Keel presentation readiness: handoff for a local session

Written 2026-12-04 from a cloud sandbox with no access to the live site, real model keys, Docker, or
the user's own machine. This file lists what was **verified**, what is **broken or risky**, and
**what a local session must check** (with commands and the result that means "pass").

Nothing in either repository was changed while writing this.

Repos:
- Keel (system): `feedofmri/keel`, branch `main` (checked on `claude/eloquent-einstein-tp0rcd`, same content)
- Thesis data and analysis: `amaterasu0001/Dataset-Silent-Failure-` (has a newer Keel snapshot in `codes/`)
- Deck: https://claude.ai/artifact/YMAf2GqQhnVLVGD5SjndBw ("Certified Patch Acceptance: Pre-Defense Final")

Ignore `keel_01.zip` in the Keel repo: the owner says it is old research only. It is also a 44 MB file
that should probably be removed from the repo root.

---

## 1. Already verified (cloud sandbox, Python 3.13, Node 22, Postgres 16)

| Check | Result |
|---|---|
| Keel engine tests `pytest -q` | 36 passed |
| `ruff check keel tests` | clean |
| Offline demo (scripted models) | runs; ends **NEEDS REVIEW** (no calibration) |
| Platform tests `cd platform && TEST_DATABASE_URL=... npm test` | 56 passed, 5 skipped (browser) |
| Browser test `E2E_BROWSER=1 ... vitest run test/browser.e2e.test.ts` | 5 passed |
| Web build `cd web && npm run build` | clean |
| Thesis repo `codes/` tests (`PYTHONPATH=. pytest` inside a copy of `codes/`) | 36 passed |
| Thesis data counts | 2,500 rows; 1,793 orig pass; 1,411 strengthened pass; 380 silent failures (21.2% of 1,791) |
| Deck rates by repo and by issue (sphinx 85/145, astropy 27/59, 419/163/16 issues) | match the data |
| Notebook rerun on `train_data.csv` (scikit-learn 1.9.1) | matches the thesis repo README, **not** the deck (see 2.4) |

---

## 2. Known problems (fix or be ready to answer)

### 2.1 Shipped calibration is degenerate (affects demo and platform)
`results/quixbugs/calibration.json`: `scorer.fitted = false`, all 20 weights 0, `n = 24`, 1 wrong,
23 of 24 scores identical (0.378). Consequences:
- The "code-aware score" does nothing in the shipped numbers; only hard gates decide.
- `web/public/data/results.json` shows AUROC 1.0, 0% risk, about 98% merge rate, flat risk slider,
  test split of 14 bugs, only `muse-spark` (no `muse-spark-open`).
- Likely cause: `keel/scoring.py:79` skips the fit when there is only one class.

### 2.2 Default setup likely never auto-merges
The shared calibration fingerprint (`be2721f50c8721ad`) was made with `muse-spark` alone, k=5.
The setup wizard and `examples/keel-demo/.keel.toml` default to `muse-spark` + `muse-spark-open`.
`keel/pipeline.py:193` then forces NEEDS REVIEW ("recalibrate before auto-merging"). Inferred from
code, not run.

### 2.3 AUTO-MERGE is never shown in a live flow
Only `tests/test_pipeline_demo.py::test_demo_with_calibration_auto_merges` produces AUTO-MERGE, with
a synthetic calibration (`scores=[0.01]*40+[0.9]*10`). The offline demo and the keel-demo repo end in
NEEDS REVIEW.

### 2.4 Deck "Models" and "Accuracy" slides disagree with the thesis README
Last feature set (12 + agreement + repo/difficulty), AUROC:

| Source | LR | RF | GB |
|---|---|---|---|
| Deck (slide `sfmodels`) and owner's local screenshot | 0.728 | 0.725 | 0.705 |
| Thesis README and cloud rerun | 0.731 | 0.741 | 0.724 |

Also the 12-feature row: deck 0.700 / 0.704 / 0.672 vs README 0.703 / 0.714 / 0.688.
Accuracy/precision/recall: deck 62.9 / 32.8 / 71.1 (LR) vs README best-model (RF) 63.5 / 33.4 / 72.4.
The LR-vs-RF ranking flips between environments and the gap (up to 0.016) is inside the 95% CI
(about +/-0.04). The slide title "Logistic regression gives the best AUROC" is not supported. Suggested:
"Three models reach similar AUROC, 0.70-0.74", show the CIs, one line that differences are within
noise, keep the "best of nine is slightly optimistic" caveat, use one run for both deck and README.
Deck slide `sfmodels` says agreement helps every model a little; the README says the agreement gain is
+0.006 and not significant (PLAN.md), so add that caveat.

### 2.5 Deck scope vs what runs
- Slide `keel` says "production error -> certified merge". Today the trigger is a failing CI run.
  The speaker notes say so; consider one line on the slide.
- The 0.728/0.74 risk model uses 12 cheap features on published patches. Keel's own scorer uses 20
  signals (and the shipped one is unfitted). Be ready for "is the model you showed what Keel runs?"
  Answer: not yet.
- The noise-corrected gate has only a synthetic simulation behind it; the human audit has not run.
  The deck already says both.

### 2.6 Thesis repo caveats
- `codes/README.md` says it is a copy of `keel_01` branch `testing`, on top of commit `a42d354`,
  **with uncommitted changes**. The exact code is not pinned by a commit. Commit or tag it.
- `codes/` has no `examples/`, no platform, no Action, only `tests/test_thesis.py`.
- Rebuilding from scratch needs network (S3, Hugging Face) and, for Oracle 2, Docker (not needed here:
  published SWE-ABS verdicts are used).

---

## 3. Tasks for the local session

Fill in the Result column. "Pass" criteria are explicit.

### A. Live platform
| # | Task | Command / action | Pass if | Result |
|---|---|---|---|---|
| A1 | Site is up | `curl -s -o /dev/null -w '%{http_code}' https://keel.boraqs.com/healthz` | `200` and body `{"ok":true}` | |
| A2 | Landing and app load | open `https://keel.boraqs.com` and `/app/` | pages render, no console errors | |
| A3 | Deployed version = `main` | check the last run of `.github/workflows/deploy-cpanel.yml` in Actions; it **skips silently** if cPanel secrets are missing | last run on `main` ended with an upload, not "skipping deploy" | |
| A4 | Sign in with GitHub | click Sign in | lands on Overview | |
| A5 | Setup wizard on a throwaway repo | pick repo, set alpha, add keys (or use saved keys) | ONE setup PR opens with workflow, `.keel.toml`, `.keel/calibration.json`, encrypted secrets | |
| A6 | Run report arrives | merge the PR, trigger a run (`/keel fix` comment or "Fix now") | run shows on Runs page; earlier history showed network trouble from GitHub to the platform, later fixed with a Keel User-Agent | |
| A7 | Demo-mode banner | open the GitHub Pages copy `https://feedofmri.github.io/keel/` | sample data is clearly labelled on every app page | |

### B. Real models and the GitHub Action
| # | Task | Command / action | Pass if | Result |
|---|---|---|---|---|
| B1 | Keys configured | `pip install -e ".[dev]" && keel doctor` (never prints keys) | each wanted model shows configured | |
| B2 | Confirm provider facts (SETUP.md) | exact Muse Spark model id and base URL; does the Baseten endpoint for `muse-spark-open-1026` return token logprobs? | answers written down | |
| B3 | Live repair | `keel repair --repo examples/demo_repo --cache ""` with real keys | PR body printed; note cost and decision | |
| B4 | Live Action in the demo repo | follow SETUP.md section 4: copy `examples/keel-demo/` to a public repo, add secrets, apply `bugs/01-discount-backwards.patch`, push | a labelled Keel PR appears | |
| B5 | See AUTO-MERGE for real | needs a calibration whose fingerprint matches the models in use; see 2.1-2.3 | at least one PR labelled AUTO-MERGE, one NEEDS REVIEW | |

### C. Thesis repo reproducibility
| # | Task | Command / action | Pass if | Result |
|---|---|---|---|---|
| C1 | Record environment | `pip freeze > requirements-lock.txt`; note Python and scikit-learn versions | file saved | |
| C2 | Rerun the notebook locally | open `5_silent_failure_results/Codes/colab_train.ipynb`, upload `Results/train_data.csv` | note which of the two result sets you get (2.4); explains the discrepancy | |
| C3 | Pick one set | decide which run the deck and README report; update the other | deck and README agree | |
| C4 | Offline thesis commands on committed records | in `codes/`: `PYTHONPATH=. python -m keel.cli eval labels-status` and `... eval rq2` on `3_records/` | runs without network; outputs match `5_silent_failure_results/` CSVs | |
| C5 | Pin the code | commit or tag the exact `keel_01` state that produced the data (`codes/README.md` says uncommitted changes) | a commit hash you can cite in the deck | |
| C6 | Tests | `cd codes && PYTHONPATH=. pytest -q` | 36 passed (matches the deck's claim) | |

### D. Deck edits (owner's artifact, not changed here)
- `sfmodels`: new title and CIs (2.4).
- `sfrobust`: use numbers from the same run as `sfmodels`.
- `keel`: one line that today's trigger is failing CI (2.5).
- Optional: add the confirmation rate and audit status once the human audit runs.

### E. Keel repo fixes (not made; small)
1. Fit the scorer or stop shipping an unfitted one; rerun QuixBugs with both models and more bugs
   (`Benchmark - QuixBugs` workflow), so the risk slider separates patches and the fingerprint matches
   the default setup. Alternatively make the wizard and `.keel.toml` default to the model set the
   shared calibration was made with.
2. Warn in the setup wizard when the chosen models will not match the shared calibration
   (`platform/src/setup/calibration.ts` already has the fingerprint).
3. Show "scorer unfitted" and the calibration size on the Calibration page.
4. Put the sample size next to every percentage on the results page.
5. Remove `keel_01.zip` and add it to `.gitignore`.

---

## 4. Suggested demo plan
1. **System:** offline repair demo -> PR body -> platform dashboard (local or live, with sample data
   clearly labelled). Show one AUTO-MERGE and one NEEDS REVIEW only if E1 is done; otherwise say
   plainly that Keel never auto-merges without a matching calibration.
2. **Thesis progress:** dataset, rates, risk list, `keel eval rq2` / `release` on committed records
   (no downloads needed). State that the human audit and the noise-corrected gate on real data are next.
3. Do not lead with "98% merge, 0% risk" from `results.json` until 2.1 is fixed.
