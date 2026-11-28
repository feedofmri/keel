import { NextLinks, PageIntro, Points, Section } from "../components/Page";
import { useTitle } from "../hooks/useTitle";
import { REPO_URL } from "../lib/env";

export default function About() {
  useTitle("About Keel");
  return (
    <>
      <PageIntro title="About Keel"
        lead="Keel is the open-source implementation of an undergraduate thesis: Certified Patch Acceptance under Imperfect Test Oracles, distribution-free false-merge guarantees for LLM repair agents. Final defence: June 2027." />

      <Section title="The question">
        <div className="split">
          <p className="p-large">If a benchmark's tests let wrong patches pass, how much is a certified false-merge guarantee for agent patches really worth, and how can it be repaired?</p>
          <div className="prose">
            <p>Repair agents now resolve real repository issues, and teams want to merge their patches without reading every one. Distribution-free risk control can certify a merge threshold, but every such certificate is computed against test labels, and the tests are imperfect.</p>
            <p>The thesis measures how far that inflates the certificate on SWE-bench Verified, using original tests, SWE-ABS strengthened tests and a human audit, and proposes a noise-corrected Learn-then-Test procedure whose bound holds on human judgment.</p>
          </div>
        </div>
      </Section>

      <Section tone="tint" title="Research questions">
        <Points cols={4} items={[
          { idx: "RQ1", title: "Inflation", text: "How far does test-label noise inflate a certified false-merge guarantee?" },
          { idx: "RQ2", title: "Silent failures", text: "Which inexpensive signals separate patches that pass the tests but are wrong?" },
          { idx: "RQ3", title: "Correction", text: "Does the noise-corrected procedure restore validity, and what does it cost in automation?" },
          { idx: "RQ4", title: "Audit economics", text: "How many human audits does a guarantee need, and how much do stronger tests save?" },
        ]} />
      </Section>

      <Section title="What is in the repository">
        <Points cols={3} items={[
          { title: "Thesis engine", text: "Fixed-sequence Learn-then-Test, noise-corrected LTT (variants A and B), and jointly calibrated merge / review / reject tiers." },
          { title: "Three oracles", text: "Fetching published agent patches, running SWE-ABS in Docker, and a blind two-rater audit with adjudication and Cohen's κ." },
          { title: "Experiments", text: "RQ1, RQ3 and RQ4 tables and charts from one command, plus a simulation with known ground truth." },
          { title: "GitHub Action", text: "The same decision on real repositories, on your own runners." },
          { title: "Platform", text: "GitHub sign-in, repository setup and run history. It labels fixes and merges nothing without a repository's own calibration." },
          { title: "History", text: <>The tool began at the Meta Global AI Developer Hackathon (October–November 2026). That record is kept in <a href={`${REPO_URL}/tree/main/docs/history`}>docs/history</a>.</> },
        ]} />
      </Section>

      <Section tone="tint" title="Licence">
        <div className="split">
          <p className="p-large">Keel is released under the MIT License. Code, data-processing scripts and this website live in one public repository.</p>
          <div className="ctas start" style={{ marginTop: 0 }}><a className="btn primary" href={REPO_URL}>View on GitHub</a><a className="btn" href={`${REPO_URL}/issues`}>Open an issue</a></div>
        </div>
      </Section>

      <NextLinks links={[
        { to: "/guarantee", title: "The guarantee", text: "What is proved, and under which assumptions." },
        { to: "/results", title: "Results", text: "Where each research question stands." },
        { to: "/dataset", title: "Dataset", text: "Agent patches with three labels each." },
      ]} />
    </>
  );
}
