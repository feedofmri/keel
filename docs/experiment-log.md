# Experiment log

One entry per run that produces numbers for the thesis: date, who, command, commit, output folder, and
what was learned. The thesis tables and charts must each trace back to an entry here.

| Date | Who | Commit | Command | Output | Notes |
|------|-----|--------|---------|--------|-------|
| 2026-11-27 | team | a42d354 | `keel eval fetch 20250807_openhands_gpt5 …` and `keel eval submission …` | `results/agents/20250807_openhands_gpt5.jsonl` (local, not committed) | Oracle 1: 499 of 500 patches, 359 resolved, matches the submission README. |
| 2026-11-28 | — | — | `keel eval analyze results/quixbugs/records.jsonl` | `web/public/data/results.json` | QuixBugs pilot regenerated with fixed-sequence LTT on the fit-split grid. LTT certifies nothing at α ≤ 20% (calibration split of 14 bugs); CRC and "merge if tests pass" both merge 97.6% with no errors. Pilot only. |

| 2026-11-28 | — | — | `keel eval simulate --n 1500 --eps-fc 0.3` then `keel eval thesis … --splits 100 --web-out web/public/data/thesis.json` | `web/public/data/thesis.json` | Method check on SIMULATED data (original tests miss 30% of wrong patches). Plain LTT and cfBH break the bound; variants A and B stay within δ. Shown on the website as a simulation, never as a finding. |

## Resolved methodology questions

**Split proportions.** The thesis experiments (`keel eval thesis`, `keel/eval/thesis.py`) put a fixed
25% of issues in the audit pool by hash, then split the remaining 75% into fit / calibration / test at
34% / 33% / 33%, i.e. about 25.5% / 24.75% / 24.75% of all issues. That matches the methodology's "25%
each" up to rounding. The 30 / 35 / 35 split belongs to the older QuixBugs pilot (`keel eval analyze`),
which has no audit pool and is not a thesis experiment. Paste-ready sentence:

> Issues are assigned to an audit pool (25%) by a hash of the issue identifier; the remaining issues are
> split at random in each of 200 repetitions into fit (34%), calibration (33%) and test (33%) sets,
> giving roughly 25% of all issues in each of the four sets.

**Rater design.** `keel eval audit-export` gives every item to rater 1 and a random share
(`--double-frac`, default 0.3) to rater 2; Cohen's κ is computed on the doubly rated items and every
disagreement is adjudicated by a third team member. Rater 1's label is used where only one rating exists.
For two independent ratings of every item, export with `--double-frac 1.0` (about twice the audit hours:
roughly 80–120 instead of 40–60). Decide with the supervisor; the default keeps the plan's 40–60 hours.
Paste-ready sentence for the default:

> Each audited patch is labelled by one rater; a random 30% is labelled independently by a second rater,
> blind to the first label, agent and test outcomes. Agreement on that subset is reported as Cohen's κ
> (target ≥ 0.6), and disagreements are resolved by a third rater. "Unsure" is counted as incorrect.
