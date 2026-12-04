import { Link } from "react-router-dom";
import { Code } from "../../components/Page";
import { useTitle } from "../../hooks/useTitle";
import { DocHead } from "../../layouts/DocsLayout";

export default function CalibrationDocs() {
  useTitle("Calibration · Keel Docs");
  return (
    <div className="prose">
      <DocHead group="Configure" title="Calibration" lead="A calibration converts the configured risk level α into a merge threshold. Keel does not merge automatically without one." />

      <h2>Contents of a calibration</h2>
      <p>A calibration JSON holds, for each held-out bug, the risk score of the fix Keel selected and whether that fix passed hidden tests. It also stores the score weights (fitted when the data contains both correct and incorrect patches that passed the checks, otherwise the hand-set defaults) and a fingerprint of the models and pipeline settings that produced it.</p>

      <h2>The shared calibration</h2>
      <p>Repositories configured through the Keel application use the shared calibration built from 24 QuixBugs programs solved with Muse Spark. In this case, the guarantee assumes that your bugs are comparable to those benchmark bugs.</p>

      <h2>Build your own</h2>
      <p>Records come from <code>keel eval</code> runs (one JSON line per bug, with the hidden-test outcome). Fit the score and build the calibration:</p>
      <Code lang="shell">{`keel eval quixbugs --models muse-spark,muse-spark-open --k 5
keel calibrate results/quixbugs/records.jsonl --out .keel/calibration.json
# options: --fit-fraction 0.5  --seed 0  --models …  --k 5  --no-attack  --triage muse-glimmer`}</Code>
      <p>Commit the file and point <code>calibration</code> in <code>.keel.toml</code> at it.</p>

      <h2>Fingerprints and staleness</h2>
      <p>If you change models, samples per model, the attacker or triage, the pipeline's fingerprint changes. Keel then refuses the old calibration and labels every fix NEEDS REVIEW, with a note saying to recalibrate. <code>keel repair --allow-stale</code> overrides this for local experiments only.</p>

      <h2>How much data</h2>
      <p>Learn-then-Test only merges once there is enough evidence. Even with no incorrect patch, at least 49 calibration bugs must fall under the threshold to certify α = 10% (99 for 5%, 23 for 20%). Each incorrect patch raises that number, so plan for a few hundred bugs.</p>

      <h2>Watching it in production</h2>
      <p>The app's <Link to="/app/calibration">Calibration</Link> page compares the observed share of incorrect automatic merges in each repository with its α, counting reverts and fixes marked as incorrect.</p>
    </div>
  );
}
