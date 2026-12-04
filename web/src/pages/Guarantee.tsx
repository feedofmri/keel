import { useMemo } from "react";
import { Link } from "react-router-dom";
import { DarkStage } from "../components/DarkStage";
import { NextLinks, PageIntro, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";
import { useResults } from "../lib/results";
import { drawGuarantee } from "../visuals/stages";

export default function Guarantee() {
  useTitle("The Keel Guarantee");
  const { data } = useResults();
  const chart = useMemo(() => (data ? drawGuarantee(data) : null), [data]);
  return (
    <>
      <PageIntro title="The Keel guarantee"
        lead="You select a risk level α. Keel certifies its merge threshold so that, with 90% probability, no more than α of automatically merged patches are incorrect." />

      <Section title="Observed error against the bound"
        lead="Each curve shows the share of automatically merged patches that were incorrect at each risk level, averaged over repeated calibration and test splits.">
        <div className="split">
          <div>
            <ul className="bullets">
              <li><b>Bound</b>: the dashed line y = α. A method that satisfies the guarantee remains at or below it.</li>
              <li><b>Keel</b>: calibrated with Learn-then-Test. It remains below the bound. Where it cannot certify a threshold it merges nothing, so its error there is zero.</li>
              <li><b>Tests pass</b>: merge whenever the visible tests pass. Overfitted patches are merged.</li>
              <li><b>Self-confidence</b>: merge when the model reports high confidence. Model confidence is poorly calibrated.</li>
            </ul>
            {data?.simulated && <p className="callout warn" style={{ marginTop: 24 }}>The chart uses simulated evaluation data until benchmark results are published. <Link to="/results">View results</Link></p>}
          </div>
          {chart ? <DarkStage draw={chart} viewBox="0 0 640 360" className="g-stage" /> : <div className="stage dark g-stage" />}
        </div>
      </Section>

      <Section tone="tint" title="How the threshold is certified">
        <div className="cards c2">
          <div className="card-x">
            <h3>Learn-then-Test</h3>
            <p className="p-small">With probability at least 1 − δ (δ = 0.1), no more than α of automatically merged patches are incorrect.</p>
            <div className="formula" style={{ marginTop: 20 }}>keep λ if P(Bin(kλ, α) ≤ wλ) ≤ δ / |Λ|, then λ̂ = max kept λ</div>
            <dl><dt>Reference</dt><dd><a href="https://arxiv.org/abs/2110.01052">Angelopoulos et al., Learn then Test (2021)</a></dd></dl>
          </div>
          <div className="card-x">
            <h3>What the symbols mean</h3>
            <dl><dt>Λ</dt><dd>16 candidate thresholds fixed in advance; testing all of them is paid for with the factor |Λ|.</dd>
              <dt>kλ, wλ</dt><dd>Calibration bugs at or under λ, and how many of those have an incorrect patch.</dd></dl>
          </div>
        </div>
      </Section>

      <Section title="Calibration">
        <div className="split">
          <ol className="steps-v">
            <li><b>Collect held-out bugs</b>Real bugs with hidden tests that are not shown to Keel. The shared calibration uses QuixBugs and SWE-bench Lite.</li>
            <li><b>Run Keel on each bug</b>Record the risk score of the selected patch and whether it passes the hidden tests.</li>
            <li><b>Compute the threshold</b>Select the largest threshold on a fixed grid that passes an exact binomial test at α.</li>
            <li><b>Apply it</b>A new patch is approved for merge only if its score is at or below that threshold.</li>
          </ol>
          <div>
            <p className="p-large">The calibration is stored with a fingerprint of the models, prompts and scorer that produced it.</p>
            <p className="p-small">If the models or prompts change, the fingerprint no longer matches and Keel does not merge automatically until the calibration is rebuilt. A calibration can be built from your own history with <code>keel calibrate</code>.</p>
            <Link className="more" to="/docs/calibration">Calibration docs <span className="arrow">→</span></Link>
          </div>
        </div>
      </Section>

      <Section tone="tint" title="Assumptions">
        <div className="cards c2">
          <div className="card-x"><h3>Comparable bugs</h3><p className="p-small">The bound is distribution-free but assumes exchangeability: new bugs and calibration bugs arise from the same kind of process. A calibration built from your own repositories provides the closest match.</p></div>
          <div className="card-x"><h3>Calibration size</h3><p className="p-small">Even with no incorrect patch, at least 49 calibration bugs must fall under the threshold to certify α = 10% (99 for 5%, 23 for 20%). With less evidence, every patch is sent for review.</p></div>
          <div className="card-x"><h3>A rate, not a per-change promise</h3><p className="p-small">Learn-then-Test bounds the share of incorrect patches among automatic merges; an individual pull request may still be incorrect. Keel therefore records reverts and allows maintainers to mark incorrect merges.</p></div>
          <div className="card-x"><h3>Definition of correctness</h3><p className="p-small">A patch is considered correct if it passes hidden tests that were not shown to Keel. The measure does not assess code style or the severity of an error.</p></div>
        </div>
      </Section>

      <NextLinks links={[
        { to: "/results", title: "Results", text: "Adjust the risk level and review the results on held-out bugs." },
        { to: "/how-it-works", title: "How it works", text: "How the risk score is computed." },
        { to: "/docs/calibration", title: "Calibration docs", text: "Build and maintain a calibration for your repositories." },
      ]} />
    </>
  );
}
