import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { GetStarted } from "../components/GetStarted";
import { HeroSea } from "../components/HeroSea";
import { ProductVideo, VIDEO_URL } from "../components/ProductVideo";
import { useTitle } from "../hooks/useTitle";
import { useResults } from "../lib/results";
import "../styles/landing.css";

const LADDER = [
  { title: "Original tests", text: "The benchmark's own hidden tests. Free, and published with every leaderboard submission. They miss some wrong patches." },
  { title: "Strengthened tests", text: "SWE-ABS tests, run in Docker. A patch that passes the originals but fails these is a potential silent failure." },
  { title: "Human audit", text: "A small random sample, checked against the issue and the developer's fix by two raters. The ground truth." },
  { title: "Certified decision", text: "Noise-corrected Learn-then-Test turns cheap labels plus the audit into one bound: merge, review, or likely wrong." },
];

// Repo-level agent patches, formal guarantee, oracle errors handled, accept/escalate. From the thesis related-work survey.
const NOVELTY: [string, string, string, string, string][] = [
  ["SWE-ABS, UTBoost, Probe to Generate", "yes", "no", "measured", "no"],
  ["Abstain and Validate (Google)", "yes", "no", "no", "yes"],
  ["CodeRefuser, RisCoSet", "function-level", "LTT", "no", "task-level"],
  ["Conformal selection, Conformal Alignment", "no", "FDR", "no", "yes"],
  ["Robust Conformalized Selection", "no", "asymptotic", "yes", "selection"],
  ["This thesis (Keel)", "yes", "finite-sample", "audit-corrected", "3 tiers"],
];

export default function Landing() {
  useTitle("Keel");
  const { data } = useResults();
  const { hash } = useLocation();

  // In-page links (/#how) still work: scroll once the section exists.
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 50);
    return () => clearTimeout(t);
  }, [hash]);

  return (
    <div className="page-landing">
      <div className="inv" data-dark-zone>
        <section className="hero"><div className="wrap">
          <h1 className="h-hero">Certified patch acceptance <span className="sig">when the tests are wrong</span></h1>
          <p className="p-large">A false-merge guarantee for LLM repair agents is only as good as the tests it was measured on. Keel measures how much imperfect tests inflate it, and corrects it with a small human audit.</p>
          <div className="ctas"><Link className="btn primary" to="/guarantee">Read the guarantee</Link><Link className="btn" to="/results">Research status</Link></div>
          <HeroSea data={data} />
        </div></section>
      </div>

      <section className="section" id="claim"><div className="wrap">
        <div className="head"><h2 className="h-sec">The claim</h2>
          <p className="p-large">A gate certified at α against benchmark tests admits more than α wrong patches when judged by stronger tests and by people. SWE-ABS reports that about 20% of patches that passed SWE-bench Verified fail its strengthened tests.</p></div>
        <div className="cols g-cols">
          <div><h4>What plain certification gives</h4><div className="f">P( FMR<sub>test</sub>(λ̂) ≤ α ) ≥ 1 − δ</div><p className="p-small">Wrong by the tests it was calibrated on.</p></div>
          <div><h4>What the thesis proves</h4><div className="f">P( FMR<sub>true</sub>(λ̂) ≤ α ) ≥ 1 − δ₁ − δ₂</div><p className="p-small">Wrong by human judgment, from test labels plus an independent audit.</p></div>
        </div>
      </div></section>

      <section className="section" id="how" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="head"><h2 className="h-sec">The oracle ladder</h2></div>
        <div className="cols steps4">
          {LADDER.map((st, i) => <div key={st.title}><div className="idx">0{i + 1}</div><h4>{st.title}</h4><p className="p-small">{st.text}</p></div>)}
        </div>
        <Link className="more" to="/how-it-works">How it works <span className="arrow">→</span></Link>
      </div></section>

      <section className="band inv" id="gap" data-dark-zone><div className="wrap">
        <div className="head"><h2 className="h-sec">Where the gap is</h2>
          <p className="p-large">No published work combines all four: repository-level agent patches, a finite-sample guarantee, test errors taken into account, and an accept-or-escalate decision.</p></div>
        <div className="cmp"><table>
          <thead><tr><th></th><th>Repo-level agent patches</th><th>Formal guarantee</th><th>Oracle errors</th><th>Accept / escalate</th></tr></thead>
          <tbody>{NOVELTY.map(([name, ...v]) => (
            <tr key={name} className={name.startsWith("This thesis") ? "keel" : ""}><td>{name}</td>{v.map((x, i) => <td key={i}>{x}</td>)}</tr>
          ))}</tbody>
        </table></div>
        <p className="fine">Summarised from abstracts; see the thesis for the full comparison. The oracle ladder itself is not new; the certified bound built on it is.</p>
        <Link className="more" to="/compare">Related work <span className="arrow">→</span></Link>
      </div></section>

      <section className="section video-sec" id="demo"><div className="wrap">
        <div className="head"><h2 className="h-sec">Keel as a GitHub Action</h2>
          <p className="p-large">The same decision runs in a repository: Keel repairs a failing test and labels the fix AUTO-MERGE or NEEDS REVIEW. This demo was recorded before the thesis method was added.</p></div>
        <ProductVideo />
        <a className="more" href={VIDEO_URL} target="_blank" rel="noopener">Watch on YouTube <span className="arrow">→</span></a>
      </div></section>

      <section className="section install-band" id="start"><div className="wrap install">
        <div className="head"><h2 className="h-sec">Try it on a repository</h2>
          <p className="p-large">Keel is set up through a single pull request. It labels fixes from the first run, and merges nothing until the repository has a calibration of its own.</p>
          <div className="ctas start"><GetStarted /></div></div>
        <div className="cols steps-start">
          <div><div className="idx">01</div><h4>Sign in with GitHub</h4><p className="p-small">Install the Keel GitHub App on the repositories you select.</p></div>
          <div><div className="idx">02</div><h4>Choose the policy</h4><p className="p-small">Pick the models, the risk level α and the method.</p></div>
          <div><div className="idx">03</div><h4>Merge the setup pull request</h4><p className="p-small">Keel adds a workflow and a configuration file, then responds to failing CI.</p></div>
        </div>
      </div></section>
    </div>
  );
}
