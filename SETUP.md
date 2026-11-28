# Setup: what's needed to go live

Everything in this repository runs on GitHub (Pages for the site, Actions for Keel, the QuixBugs pilot and
Oracle 2 batches) and on the cPanel host for the platform. These steps need the repository owner.
**Never commit keys:** use repository secrets. The thesis experiments themselves need no model keys:
see [`docs/thesis-gap1.md`](docs/thesis-gap1.md).

## 1. Turn on the website (2 minutes)
Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
Then re-run the **Deploy site** workflow (Actions tab). The site appears at
`https://feedofmri.github.io/keel/`.

## 2. Model access (only for the GitHub Action's own repairs and the QuixBugs pilot)
Settings → Secrets and variables → Actions.

| Name | Kind | Value |
|------|------|-------|
| `KEEL_MUSE_SPARK_BASE_URL` | secret | Meta Model API base URL (OpenAI-compatible, ends before `/chat/completions`) |
| `KEEL_MUSE_SPARK_API_KEY` | secret | Meta Model API key |
| `KEEL_MUSE_SPARK_MODEL` | secret | Muse Spark model id |
| `KEEL_SPARK_OPEN_API_KEY` | secret | Baseten (or other partner) key for Muse Spark Open |
| `KEEL_SPARK_OPEN_BASE_URL` | variable | only if not Baseten's `https://inference.baseten.co/v1` |
| `KEEL_GLIMMER_BASE_URL`, `KEEL_GLIMMER_MODEL` | variables | optional: Muse Glimmer endpoint |
| `KEEL_GLIMMER_API_KEY` | secret | optional |
| `KEEL_*_PRICE_IN`, `KEEL_*_PRICE_OUT` | variables | $ per 1M input/output tokens. Optional for `muse-spark-1.1` and `muse-spark-1.3` ($1.25 / $4.25 built in); needed for other models, or their cost shows as $0 |

Check locally with `keel doctor` (it never prints keys).

> To confirm with the providers: (a) the exact Muse Spark model id and base URL; (b) whether the
> Baseten endpoint for `meta-models/muse-spark-open-1026` returns token `logprobs` (Keel uses them if
> present, and still works without them).

## 3. Thesis runs and the pilot
- **Thesis:** follow [`docs/thesis-gap1.md`](docs/thesis-gap1.md). Oracle 2 can run on GitHub's runners:
  Actions → **Oracle 2 – SWE-ABS (batched)** → *Run workflow* (experimental). Publish results to the site
  with `keel eval thesis … --web-out web/public/data/thesis.json`, and log every run in
  [`docs/experiment-log.md`](docs/experiment-log.md).
- **QuixBugs pilot (already done):** Actions → **Benchmark – QuixBugs** reproduces it (about 1 hour,
  400 model generations). It only tests the pipeline. The SWE-bench Lite benchmark with Keel's own
  generator was removed: the thesis uses patches published by agents on SWE-bench Verified.

## 4. Live demo repository
1. Create a **public** repo `feedofmri/keel-demo`.
2. Copy everything from [`examples/keel-demo/`](examples/keel-demo/) into it.
3. Add the same secrets as in step 2.
4. Settings → Actions → General → Workflow permissions: **Read and write** and
   **Allow GitHub Actions to create and approve pull requests**.
5. Build a calibration scoped to the demo repository and commit it as `.keel/calibration.json` there:
   `keel calibrate results/quixbugs/records.jsonl --repo <owner>/keel-demo --out .keel/calibration.json`.
   A calibration without `--repo` is a benchmark one and only labels fixes. (This is for the demo only:
   QuixBugs bugs are not exchangeable with the demo repository's, so the guarantee is illustrative.)
6. Apply `bugs/01-discount-backwards.patch`, push, and watch a Keel PR appear.

## 5. Publish the Action
Repositories run `uses: feedofmri/keel@stable`. CI moves the `stable` branch to `main` after the
tests pass, so a fix reaches every repository without a new release. (A `v1` tag also exists for
anyone who wants a fixed version.)

## 6. Hackathon submission (historical)
The hackathon submission notes, demo-video script and build log are kept in [`docs/history/`](docs/history/).
