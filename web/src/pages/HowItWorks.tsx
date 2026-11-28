import { Link } from "react-router-dom";
import { DarkStage } from "../components/DarkStage";
import { NextLinks, PageIntro, Points, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";
import { drawAttack, drawDecide, drawGenerate, drawScore } from "../visuals/stages";

const STAGES = [
  { title: "Generate", draw: drawGenerate, cap: "keel repair · 10 candidates",
    text: "In a repository, Keel analyses the failing tests and the traceback, then requests candidate patches from the configured models. In the thesis study, patches come from published agents instead.",
    points: ["By default, five candidates per model (k = 5), from two independent models.",
      "Each request includes the failing test, its output and the source code referenced by the traceback.",
      "Each candidate is applied in an isolated git workspace and tested against the repository's test suite."] },
  { title: "Attack", draw: drawAttack, cap: "candidates × adversarial tests",
    text: "Passing the original failing test is not sufficient. A model writes additional tests that target the behaviour on which the candidates disagree.",
    points: ["The attacking model reviews all candidates and targets the points where they differ.",
      "Every candidate is run against every adversarial test, and the results contribute to its score.",
      "Patches that satisfy only the visible test are typically identified at this stage."] },
  { title: "Score", draw: drawScore, cap: "risk score · lower is safer",
    text: "Each candidate must pass a set of mandatory checks and is then assigned a risk score between 0 and 1.",
    points: ["Mandatory checks: the patch applies cleanly, the failing tests pass, existing tests continue to pass, and there are no syntax errors, timeouts or changes to tests or CI.",
      "Scoring signals: adversarial test results, agreement across samples and models, patch size, proximity to the traceback, static-analysis changes and token log-probabilities.",
      "The candidate with the lowest risk score is selected."] },
  { title: "Decide", draw: drawDecide, cap: "labelled pull requests",
    text: "The selected patch is compared with thresholds certified for the configured risk level α, on a calibration built for this repository.",
    points: ["At or below the merge threshold, the pull request is labelled AUTO-MERGE.",
      "In the certified reject region, it is labelled NEEDS REVIEW and LIKELY WRONG. Otherwise NEEDS REVIEW, with the points a reviewer should examine.",
      "By default the label is informational. When automatic merging is enabled, GitHub merges the pull request once required checks pass."] },
];

export default function HowItWorks() {
  useTitle("How Keel Works");
  return (
    <>
      <PageIntro title="How Keel works"
        lead="Each patch gets a risk score and up to three labels, from oracles of increasing cost. A threshold certified on those labels decides: merge, review, or likely wrong." />

      <Section title="The oracle ladder" lead="The thesis labels every agent patch on SWE-bench Verified three ways. Each rung is more accurate and more expensive than the one before.">
        <Points cols={4} items={[
          { idx: "01", title: "Original tests", text: "The benchmark's hidden FAIL_TO_PASS and PASS_TO_PASS tests. Free: published with each leaderboard submission." },
          { idx: "02", title: "Strengthened tests", text: "SWE-ABS tests run in Docker on patches that passed the originals. Pass then fail marks a potential silent failure." },
          { idx: "03", title: "Human audit", text: "A random quarter of issues, checked by two raters against the issue and the developer's fix, with adjudication and Cohen's κ." },
          { idx: "04", title: "Certified threshold", text: "Score fitted on original labels only; noise-corrected LTT combines the calibration split and the audit into one bound." },
        ]} />
        <p className="p-small" style={{ marginTop: 24 }}>Issues are split by a hash of their identifier into fit, audit, calibration and test sets, one patch per issue, so patches for the same issue never sit on both sides. <Link to="/docs/reproduce">Run it yourself →</Link></p>
      </Section>

      <Section title="Keel in a repository" lead="The same decision runs as a GitHub Action on your own runners.">
        <div className="stack">
          {STAGES.map((s, i) => (
            <div className="split mid" key={s.title}>
              <div>
                <div className="idx mono muted" style={{ fontSize: 12 }}>0{i + 1}</div>
                <h3 className="h-panel">{s.title}</h3>
                <p className="p-small">{s.text}</p>
                <ul className="bullets">{s.points.map(p => <li key={p}>{p}</li>)}</ul>
              </div>
              <DarkStage draw={s.draw} caption={s.cap} />
            </div>
          ))}
        </div>
      </Section>

      <Section tone="tint" title="When Keel runs" lead="Keel runs on your own GitHub Actions runners. No code is executed on Keel's servers.">
        <Points cols={4} items={[
          { idx: "01", title: "CI failure", text: <>The <code>workflow_run</code> trigger starts a run when the selected workflow fails.</> },
          { idx: "02", title: "Comment command", text: <>A user with write access comments <code>/keel fix</code> on a pull request.</> },
          { idx: "03", title: "Fix now", text: "A maintainer selects Fix now on the repository page in the Keel application." },
          { idx: "04", title: "Manual run", text: <>The Keel workflow is started from the Actions tab (<code>workflow_dispatch</code>).</> },
        ]} />
      </Section>

      <Section title="The pull request">
        <div className="split">
          <div>
            <p className="p-large">Each run produces a pull request on a <code>keel/</code> branch. The label records the decision, and the description documents the evidence.</p>
            <ul className="bullets">
              <li>The decision, the risk score and the threshold used for comparison.</li>
              <li>A statement of the guarantee and the calibration on which it is based.</li>
              <li>The factors behind the score and a summary of every candidate considered.</li>
              <li>A run summary is reported to the Keel application and shown on the dashboard.</li>
            </ul>
          </div>
          <div className="pr-mock">
            <div className="bar"><span className="pill auto"><span className="dot" />AUTO-MERGE</span><b>Keel fix for 1 failing test</b><span className="muted">#41</span></div>
            <div className="body">
              <div><h5>Decision</h5>The risk score of 0.001 is below the calibrated threshold of 0.375 at α = 10%.</div>
              <div><h5>Why</h5><ul><li>passes 100% of the adversarial tests</li><li>the second model independently reached the same behaviour</li></ul></div>
              <div><h5>Candidates</h5>
                <table><thead><tr><th>candidate</th><th>risk</th><th>attacks</th></tr></thead>
                  <tbody><tr><td>muse-spark#0 ✓</td><td>0.001</td><td>6/6</td></tr><tr><td>spark-open#4</td><td>0.001</td><td>6/6</td></tr><tr><td>spark-open#1</td><td>0.939</td><td>3/6</td></tr></tbody></table></div>
              <div className="muted" style={{ fontSize: 12.5 }}>Guarantee: with probability at least 90%, at most 10% of auto-merged patches fail the held-out tests, on this repository's calibration. Tests can miss wrong patches, so the true rate can be higher.</div>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="tint" title="Safeguards">
        <Points cols={3} items={[
          { title: "Protected files", text: "A candidate that modifies tests, CI configuration or .keel.toml is rejected, so a patch cannot pass by weakening the checks." },
          { title: "Isolated environment", text: "Model-generated code runs in an environment from which repository secrets have been removed." },
          { title: "Calibration required", text: "If calibration data is missing, was built for another repository or a benchmark, or was produced for different models or prompts, every patch is sent for review." },
          { title: "Branch protection", text: "Automatic merging uses GitHub auto-merge, so branch protection rules and required checks remain in force." },
          { title: "Label-only default", text: "Unless automatic merging is enabled, AUTO-MERGE is a label and a maintainer completes the merge." },
          { title: "Time limits", text: "Every test run has a timeout, and a candidate that exceeds it is rejected." },
        ]} />
        <p className="p-small" style={{ marginTop: 40 }}>Data handling is described on the <Link to="/security">Security</Link> page.</p>
      </Section>

      <NextLinks links={[
        { to: "/guarantee", title: "The guarantee", text: "How the threshold is calibrated and what it guarantees." },
        { to: "/results", title: "Results", text: "Where each research question stands." },
        { to: "/docs", title: "Quickstart", text: "Connect a repository and complete the setup." },
      ]} />
    </>
  );
}
