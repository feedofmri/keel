import { Link } from "react-router-dom";
import { NextLinks, PageIntro, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";

const FIELDS: [string, string][] = [
  ["task_id", "SWE-bench Verified instance, e.g. django__django-11099"],
  ["candidate_id", "submission and patch, one patch per issue"],
  ["labels.orig", "wrong by the original hidden tests (true / false)"],
  ["labels.abs", "wrong by SWE-ABS strengthened tests, or null if not run"],
  ["labels.human", "wrong by human audit, only for the random audit pool, else null"],
  ["features", "signals for the score: diff size, files and hunks, test-file edits, issue–code similarity, trajectory steps, optional LLM judge"],
];

const STATUS: [string, string, string][] = [
  ["OpenHands + GPT-5 (20250807)", "499 patches, 359 resolved", "Oracle 1 done · Oracle 2 image built, not run · audit not started"],
  ["Agentless 1.5 + Claude 3.5 Sonnet (20241202)", "500 issues", "Planned"],
];

export default function Dataset() {
  useTitle("Keel Dataset");
  return (
    <>
      <PageIntro title="Dataset"
        lead="Published agent patches for the 500 SWE-bench Verified issues, each with up to three labels: original tests, strengthened tests and a human audit. It will be released with the thesis." />

      <Section title="Status">
        <div className="table-scroll"><table className="data">
          <thead><tr><th>Agent</th><th>Patches</th><th>Labels</th></tr></thead>
          <tbody>{STATUS.map(([a, n, s]) => <tr key={a}><td>{a}</td><td>{n}</td><td>{s}</td></tr>)}</tbody>
        </table></div>
        <p className="p-small" style={{ marginTop: 16 }}>Release plan: a Zenodo archive with a DOI at submission, linked here and in the README.</p>
      </Section>

      <Section tone="tint" title="One record per patch">
        <div className="table-scroll"><table className="data">
          <thead><tr><th>Field</th><th>Meaning</th></tr></thead>
          <tbody>{FIELDS.map(([f, m]) => <tr key={f}><td><code>{f}</code></td><td>{m}</td></tr>)}</tbody>
        </table></div>
        <p className="p-small" style={{ marginTop: 16 }}>A patch that passes the original tests but fails the strengthened ones is a potential silent failure. It is confirmed only when the audit labels it wrong, because strengthened tests are themselves model-written and can reject correct patches.</p>
      </Section>

      <Section title="Sources and licences">
        <ul className="bullets">
          <li><b>Issues and tests:</b> SWE-bench Verified (Jimenez et al., ICLR 2024).</li>
          <li><b>Patches and original labels:</b> leaderboard submissions in swe-bench/experiments.</li>
          <li><b>Strengthened tests:</b> SWE-Bench_Verified_ABS (Yu et al., ICML 2026), Apache-2.0, run with the SWE-ABS harness.</li>
          <li><b>Human labels:</b> the team's own audit, with the protocol and κ published alongside.</li>
        </ul>
        <p className="p-small" style={{ marginTop: 16 }}>Caveats: SWE-bench Verified issues may appear in model training data, and every repository is Python. Both are discussed as threats to validity.</p>
      </Section>

      <NextLinks links={[
        { to: "/docs/reproduce", title: "Reproduce", text: "Build the dataset yourself." },
        { to: "/results", title: "Results", text: "Where each research question stands." },
        { to: "/guarantee", title: "The guarantee", text: "How the labels are used." },
      ]} />
      <p className="muted" style={{ fontSize: 13, textAlign: "center", margin: "0 0 40px" }}><Link to="/about">About the project</Link></p>
    </>
  );
}
