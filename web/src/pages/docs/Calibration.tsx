import { Link } from "react-router-dom";
import { Code } from "../../components/Page";
import { useTitle } from "../../hooks/useTitle";
import { DocHead } from "../../layouts/DocsLayout";

export default function CalibrationDocs() {
  useTitle("Calibration · Keel Docs");
  return (
    <div className="prose">
      <DocHead group="Configure" title="Calibration" lead="A calibration turns the risk level α into certified thresholds. It must be built for the repository it is used in: Keel never merges automatically without one." />

      <h2>Contents of a calibration</h2>
      <p>A calibration JSON holds, for each held-out bug, the risk score of the selected fix and whether it was wrong by the calibration labels. It also stores the fitted score weights, the threshold grid fixed on the fit split, a fingerprint of the models and pipeline settings, its <code>scope</code>, and optionally an independent human-audited split (<code>audit_scores</code>, <code>audit_missed</code>) for the noise-corrected method.</p>

      <h2>Scope: one repository</h2>
      <p>The guarantee holds only for fixes that resemble the calibration set. A calibration has a scope: <code>repo:owner/name</code>, or <code>benchmark</code> when it was built on QuixBugs, SWE-bench or another project. Keel uses a calibration to merge only in the repository it names. A benchmark calibration still works locally and in evaluations, but in a repository it only labels. The app no longer adds a shared calibration to new repositories for this reason.</p>

      <h2>Build your own</h2>
      <p>Records are one JSON line per bug with the label of the selected fix: from <code>keel eval</code> runs, or from your own repository's fixes labelled after review. Fit the score and build the calibration, naming the repository:</p>
      <Code lang="shell">{`keel calibrate my-repo-records.jsonl --repo owner/name --out .keel/calibration.json
# options: --fit-fraction 0.4  --seed 0  --models …  --k 5  --no-attack  --triage muse-glimmer`}</Code>
      <p>Commit the file and point <code>calibration</code> in <code>.keel.toml</code> at it. For <code>method = "noisy"</code>, the file must also carry the audit split; see <Link to="/docs/reproduce">Reproduce the thesis</Link> for how audits are collected.</p>

      <h2>Fingerprints and staleness</h2>
      <p>If you change models, samples per model, the attacker or triage, the pipeline's fingerprint changes. Keel then refuses the old calibration and labels every fix NEEDS REVIEW, with a note saying to recalibrate. <code>keel repair --allow-stale</code> overrides this for local experiments only.</p>

      <h2>How much data</h2>
      <p>With Learn-then-Test at δ = 10% and no errors among them, certifying α = 20% needs at least 11 merged calibration fixes, α = 10% needs 22 and α = 5% needs 45. Errors raise these numbers, and at an error rate of α or more nothing can be certified. The whole calibration set must be larger, because only fixes below the threshold count. The noise-corrected method also needs roughly 100 to 300 audited fixes.</p>

      <h2>Watching it in production</h2>
      <p>The app's <Link to="/app/calibration">Calibration</Link> page compares the observed share of incorrect automatic merges in each repository with its α, counting reverts and fixes marked as incorrect.</p>
    </div>
  );
}
