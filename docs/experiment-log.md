# Experiment log

One entry per run that produces numbers for the thesis: date, who, command, commit, output folder, and
what was learned. The thesis tables and charts must each trace back to an entry here.

| Date | Who | Commit | Command | Output | Notes |
|------|-----|--------|---------|--------|-------|
| 2026-11-27 | team | a42d354 | `keel eval fetch 20250807_openhands_gpt5 …` and `keel eval submission …` | `results/agents/20250807_openhands_gpt5.jsonl` (local, not committed) | Oracle 1: 499 of 500 patches, 359 resolved, matches the submission README. |
| 2026-11-28 | — | — | `keel eval analyze results/quixbugs/records.jsonl` | `web/public/data/results.json` | QuixBugs pilot regenerated with fixed-sequence LTT on the fit-split grid. LTT certifies nothing at α ≤ 20% (calibration split of 14 bugs); CRC and "merge if tests pass" both merge 97.6% with no errors. Pilot only. |

## Open items before writing the methodology chapter

- Split proportions: the methodology says fit / audit / calibration / test at 25% each; the code puts
  25% in the audit pool and splits the rest 30 / 35 / 35 (22.5% / 26.25% / 26.25%). Pick one and make
  both agree.
- Raters: the methodology says two raters judge every item; the code has rater 1 on every item and
  rater 2 on about 30%, with κ measured on that 30%. Describe what the code does, or change it.
