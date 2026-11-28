import { NextLinks, PageIntro, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";

type Mark = "y" | "p" | "n";
const COLS = ["Writes the fix", "Tests its own fix adversarially", "Decides without a human", "Calibrated error bound", "Explains the decision", "Open source"];

// The research landscape, from the thesis related-work survey (judged mostly from abstracts; verify before citing).
const RESEARCH: [string, string, string][] = [
  ["Robust Conformalized Selection with Noisy Responses (2026)", "Closest method", "FDR-controlled selection with noisy labels, but asymptotic and empirical-Bayes, with no audit and not for code. Keel's bound is finite-sample and measures noise with a small human audit."],
  ["Conformal selection (Jin & Candès) · Conformal Alignment", "Baseline", "Finite-sample FDR selection that assumes clean labels. The thesis compares against conformal BH and shows it also breaks when labels are noisy."],
  ["Certified Selective Automation of LLM Agent Evaluation (2026)", "Closest framework", "Automates part of agent evaluation with an error certificate, but bootstrap-based and for trajectories, not patches."],
  ["CodeRefuser · RisCoSet (2026)", "Closest code work", "Learn-then-Test for abstention and risk-controlling sets on function-level benchmarks (HumanEval, MBPP), not repository patches."],
  ["SWE-ABS · UTBoost · Probe to Generate · Accepted but Wrong", "Motivation and data", "Show that weak tests let wrong patches pass. SWE-ABS supplies Keel's second oracle. None gives a guarantee."],
  ["Einbinder et al., label noise in conformal prediction", "Theory", "Noisy labels usually make conformal prediction conservative, except for anti-dispersive noise; the effect on risk control is left open. Patch-test noise is exactly the one-sided, risky kind."],
  ["Abstain and Validate (Google, 2026)", "Industry context", "Abstention and validation for agent patches in production, with heuristic thresholds and no error bound."],
];
const ROWS: [string, Mark[], string][] = [
  ["Copilot “Fix with Copilot”", ["y", "n", "n", "n", "p", "n"], "Starts from a failed Actions job; Copilot pushes a fix and requests a review."],
  ["Sentry Seer", ["y", "n", "n", "n", "y", "n"], "Identifies the root cause from production telemetry, then hands off to Copilot to open a pull request."],
  ["Devin, Cursor agents, Codex", ["y", "p", "n", "n", "p", "n"], "General-purpose coding agents. Their pull requests are merged considerably less often than those written by people."],
  ["OpenHands (critic)", ["y", "n", "n", "n", "n", "y"], "A learned critic ranks candidate solutions but does not indicate whether the best one can be trusted."],
  ["Agentless", ["y", "p", "n", "n", "n", "y"], "Filters by regression tests and selects by consensus. It always submits a patch and does not abstain."],
  ["Renovate Merge Confidence", ["n", "n", "y", "n", "p", "p"], "Merges dependency updates automatically based on aggregated data. It does not evaluate new code and provides no statistical bound."],
  ["Keel", ["y", "y", "y", "y", "y", "y"], "Scores patches and merges automatically only below a threshold certified on the repository's own calibration, optionally corrected for test errors with a human audit."],
];

export default function Compare() {
  useTitle("Keel Compared");
  return (
    <>
      <PageIntro title="Related work"
        lead="No published work combines repository-level agent patches, a finite-sample guarantee, test errors taken into account, and an accept-or-escalate decision. The novelty is the certified bound, not the oracle ladder or conformal methods on code in general." />

      <Section title="Research">
        <div className="cards c2">
          {RESEARCH.map(([name, role, text]) => <div className="card-x" key={name}><span className="tag">{role}</span><h3 style={{ marginTop: 8 }}>{name}</h3><p className="p-small">{text}</p></div>)}
        </div>
      </Section>

      <Section tone="tint" title="Tools in use today">
        <div className="cmp-full"><table>
          <thead><tr><th></th>{COLS.map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{ROWS.map(([name, marks]) => (
            <tr key={name} className={name === "Keel" ? "keel" : ""}><td>{name}</td>{marks.map((m, i) => <td key={i} className={m} aria-label={{ y: "yes", p: "partly", n: "no" }[m]} />)}</tr>
          ))}</tbody>
        </table></div>
        <div className="legend-inline"><span><span className="sig">●</span> yes</span><span><span style={{ color: "var(--review)" }}>◐</span> partly</span><span>— no</span></div>
      </Section>

      <Section title="Tool summaries">
        <div className="cards c2">
          {ROWS.map(([name, , text]) => <div className="card-x" key={name}><h3 style={{ marginTop: 0 }}>{name}</h3><p className="p-small">{text}</p></div>)}
        </div>
      </Section>

      <Section title="Working alongside other agents">
        <div className="split">
          <p className="p-large">Keel's guarantee does not depend on how a patch was produced. A stronger generator increases the automatic merge rate without weakening the bound.</p>
          <ul className="bullets">
            <li>Other tools currently lead on solve rate for complex repository-level bugs and on root-cause analysis from production telemetry.</li>
            <li>The thesis uses patches published by OpenHands and Agentless, so the result does not depend on Keel's own generator.</li>
            <li>Sources for each statement are listed in the <a href="https://github.com/feedofmri/keel/blob/main/docs/history/competitive-landscape.md">competitive landscape notes</a> (October 2026).</li>
          </ul>
        </div>
      </Section>

      <NextLinks links={[
        { to: "/guarantee", title: "The guarantee", text: "The meaning of a calibrated error bound." },
        { to: "/results", title: "Results", text: "Where each research question stands." },
        { to: "/docs", title: "Quickstart", text: "Set up Keel on a repository." },
      ]} />
    </>
  );
}
