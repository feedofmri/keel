import { Link } from "react-router-dom";
import { NextLinks, PageIntro, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";

export default function Guarantee() {
  useTitle("The Keel Guarantee");
  return (
    <>
      <PageIntro title="The guarantee"
        lead="You choose a risk level α: the share of automatically merged fixes you accept being wrong. Keel merges only below a threshold certified for that α. The thesis asks what that certificate is worth when the tests themselves are wrong, and how to repair it." />

      <Section title="The problem: certificates are computed against tests"
        lead="Every distribution-free acceptance guarantee counts a merged patch as wrong only when a test catches it. Benchmark tests miss wrong patches: SWE-ABS reports that about one in five patches that passed SWE-bench Verified fail stronger tests. A gate certified at α on the original tests can therefore let through more than α wrong patches.">
        <div className="cards c2">
          <div className="card-x">
            <span className="tag">what plain LTT certifies</span>
            <h3>Wrong by the tests</h3>
            <div className="formula" style={{ marginTop: 16 }}>P( FMR<sub>test</sub>(λ̂) ≤ α ) ≥ 1 − δ</div>
            <p className="p-small" style={{ marginTop: 12 }}>True only for the labels it was calibrated on. Wrong patches that pass the tests are invisible to it.</p>
          </div>
          <div className="card-x">
            <span className="tag">what the thesis targets</span>
            <h3>Wrong in fact</h3>
            <div className="formula" style={{ marginTop: 16 }}>P( FMR<sub>true</sub>(λ̂) ≤ α ) ≥ 1 − δ₁ − δ₂</div>
            <p className="p-small" style={{ marginTop: 12 }}>A bound on the share of merged patches that are wrong by human judgment, using test labels plus a small human audit.</p>
          </div>
        </div>
      </Section>

      <Section tone="tint" title="Why the correction works">
        <div className="split">
          <div>
            <p className="p-large">A wrong patch either fails the tests, or passes them while being wrong.</p>
            <div className="formula" style={{ marginTop: 16 }}>FMR<sub>true</sub>(λ) ≤ P(tests fail | s ≤ λ) + ε(λ)</div>
            <p className="p-small" style={{ marginTop: 12 }}>ε(λ) is the share of patches below the threshold that pass the tests but are wrong. Correct patches that fail the tests only make the bound looser, so the noise is one-sided and only test misses are counted.</p>
          </div>
          <ol className="steps-v">
            <li><b>U₁ from the calibration split</b>An exact Clopper–Pearson upper bound, at level δ₁, on the share of merged patches the tests reject.</li>
            <li><b>U₂ from an independent audit</b>An exact bound, at level δ₂, on ε(λ), from randomly chosen patches that people checked against the issue and the developer's fix.</li>
            <li><b>Fixed-sequence testing</b>On a grid fixed before calibration, accept thresholds from strict to loose while U₁ + U₂ ≤ α, and stop at the first failure.</li>
            <li><b>Three tiers</b>Score at or below λ̂: merge. Score in the certified reject region: likely wrong. Otherwise: review.</li>
          </ol>
        </div>
      </Section>

      <Section title="Methods in Keel">
        <div className="cards c3">
          <div className="card-x">
            <span className="tag">default · method = "ltt"</span>
            <h3>Learn-then-Test</h3>
            <p className="p-small">With probability at least 1 − δ, at most α of merged patches fail the calibration tests. Fixed-sequence testing on a grid from the fit split.</p>
            <dl><dt>Reference</dt><dd><a href="https://arxiv.org/abs/2110.01052">Angelopoulos et al., Learn then Test</a></dd></dl>
          </div>
          <div className="card-x">
            <span className="tag">method = "noisy"</span>
            <h3>LTT corrected by an audit</h3>
            <p className="p-small">With probability at least 1 − δ, at most α of merged patches are wrong by human judgment. Variant A calibrates on the original tests, variant B on strengthened tests, so the audit has less to catch.</p>
            <dl><dt>Status</dt><dd>The thesis contribution. The proof is being written and checked.</dd></dl>
          </div>
          <div className="card-x">
            <span className="tag">legacy · method = "crc"</span>
            <h3>Conformal risk control</h3>
            <p className="p-small">On average, at most α of all runs end with a wrong patch merged. This does not bound the error among merged patches, which is what a team usually wants.</p>
            <dl><dt>Reference</dt><dd><a href="https://arxiv.org/abs/2208.02814">Angelopoulos et al., Conformal Risk Control</a></dd></dl>
          </div>
        </div>
      </Section>

      <Section tone="tint" title="Assumptions, stated plainly">
        <div className="cards c2">
          <div className="card-x"><h3>Comparable patches</h3><p className="p-small">Calibration and new patches must be exchangeable: same agent, same models, same kind of repository. A calibration measured on a benchmark does not carry over to your repository, so Keel never uses one to merge there.</p></div>
          <div className="card-x"><h3>A random, independent audit</h3><p className="p-small">The audited patches are chosen by a hash of the issue identifier, not by score or by disagreement between oracles, and they are kept apart from the calibration split.</p></div>
          <div className="card-x"><h3>Correct human labels</h3><p className="p-small">The audit is treated as ground truth. Two raters label independently on a share of items, disagreements are adjudicated, agreement is reported as Cohen's κ, and "unsure" counts as wrong.</p></div>
          <div className="card-x"><h3>A rate, not a promise about one patch</h3><p className="p-small">Certification applies to a threshold over many patches. An individual merged patch can still be wrong, which is why Keel records reverts and lets maintainers mark wrong merges.</p></div>
          <div className="card-x"><h3>Calibration size</h3><p className="p-small">With zero errors, certifying α = 10% at δ = 10% needs at least 22 merged calibration patches; α = 5% needs 45. Below that, nothing is certified and every fix goes to review.</p></div>
          <div className="card-x"><h3>Fixed before looking</h3><p className="p-small">The score and the threshold grid are fixed on the fit split before the calibration and audit data are used. A fingerprint of models, prompts and scorer stops a stale calibration from merging.</p></div>
        </div>
      </Section>

      <NextLinks links={[
        { to: "/results", title: "Results", text: "Where each research question stands." },
        { to: "/how-it-works", title: "How it works", text: "The three oracles and the decision." },
        { to: "/docs/calibration", title: "Calibration docs", text: "Build a calibration for your repository." },
      ]} />
      <p className="muted" style={{ fontSize: 13, textAlign: "center", margin: "0 0 40px" }}>The noise-corrected guarantee is a thesis result under review. <Link to="/about">About the project</Link></p>
    </>
  );
}
