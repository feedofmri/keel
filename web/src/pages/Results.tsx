import { useState } from "react";
import { Link } from "react-router-dom";
import { NextLinks, Points, Section } from "../components/Page";
import { Chart } from "../components/Chart";
import { Segmented } from "../components/Segmented";
import { useTitle } from "../hooks/useTitle";
import { lttThreshold, NEVER, pct, stats } from "../lib/conformal";
import { MODEL_NAMES } from "../lib/format";
import { useResults, type Results as R } from "../lib/results";
import { histogram, lineChart, type Series } from "../visuals/charts";
import "../styles/results.css";

const SERIES: Record<string, { name: string; color: string; width: number }> = {
  keel_ltt: { name: "Keel", color: "--series-1", width: 2.5 },
  tests_pass: { name: "Merge if tests pass", color: "--series-3", width: 2 },
  self_confidence: { name: "Model self-confidence ≥ 1−α", color: "--series-4", width: 2 },
  uncalibrated_score: { name: "Keel score, no calibration", color: "--series-5", width: 2 },
};
const AXIS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
type Metric = "risk" | "fdr";

function Legend({ items }: { items: Series[] }) {
  return <div className="legend">{items.map(s => <span key={s.key}><i className={s.dash ? "dash" : ""} style={s.dash ? undefined : { background: `var(${s.color})` }} />{s.name}</span>)}</div>;
}

export default function Results() {
  useTitle("Keel Results");
  const { data, error } = useResults();
  const [alpha, setAlpha] = useState(0.1);
  const thr = data ? lttThreshold(data.slider.cal, alpha, data.evaluation.delta || 0.1) : NEVER;
  return (
    <>
    <div className="page-results">
      <div className="wrap">
        <section className="band inv" data-dark-zone style={{ padding: "104px 0 56px", marginTop: -64 }}>
          <h1 className="h-hero" style={{ margin: "18px 0 12px" }}>Benchmark results</h1>
          <p className="p-large" style={{ margin: "0 0 28px" }}>Select a risk level to see the share of fixes Keel would merge automatically and the observed error rate.</p>
          {error && <div className="banner">Could not load results: {error}</div>}
          {data ? <Explorer data={data} alpha={alpha} setAlpha={setAlpha} thr={thr} />
            : !error && <p className="muted">Loading results…</p>}
        </section>
        {data && <Details data={data} alpha={alpha} thr={thr} />}
      </div>
    </div>
    <Section tone="tint" title="Methodology">
      <Points cols={4} items={[
        { idx: "01", title: "Hidden tests", text: "Keel is shown half of each bug's failing tests. A patch is counted as correct only if it also passes the hidden half." },
        { idx: "02", title: "Official harnesses", text: "QuixBugs labels are verified for all 40 programs. A SWE-bench Lite adapter for the official Docker harness is included; it has not been run yet." },
        { idx: "03", title: "Repeated splits", text: "Bugs are divided into fitting, calibration and test sets 200 times at random. Curves show the mean." },
        { idx: "04", title: "Baseline policies", text: "Merging when tests pass, merging on model self-confidence, and Keel's score without calibration." },
      ]} />
      <Link className="more" to="/docs/evaluation">Reproduce the evaluation <span className="arrow">→</span></Link>
    </Section>
    <NextLinks links={[
      { to: "/guarantee", title: "The guarantee", text: "Why Keel remains within the bound." },
      { to: "/models", title: "Meta models", text: "The contribution of each model to the score." },
      { to: "/docs", title: "Quickstart", text: "Set up Keel on a repository." },
    ]} />
    </>
  );
}

interface ExplorerProps { data: R; alpha: number; setAlpha: (a: number) => void; thr: number }

/** Risk-level slider and the four KPI tiles for one fixed calibration/test split. */
function Explorer({ data, alpha, setAlpha, thr }: ExplorerProps) {
  const ev = data.evaluation, cal = data.slider.cal, delta = ev.delta || 0.1;
  const st = stats(data.slider.test, thr);
  const near = (f: Metric) => {
    const rows = ev.methods.keel_ltt || []; let r = rows[0];
    for (const x of rows) if (Math.abs(x.alpha - alpha) < Math.abs(r.alpha - alpha)) r = x;
    return r ? `${pct(r[f], 1)} at α = ${pct(r.alpha)}` : "–";
  };
  return (
    <>
      {data.simulated && <div className="banner" style={{ marginBottom: 18 }}>These results use simulated evaluation data, not benchmark runs.</div>}
      <section className="card controls">
        <div className="slider-row">
          <label htmlFor="alpha"><span>Risk level α</span><span>{pct(alpha)}</span></label>
          <input id="alpha" type="range" min={0.01} max={0.5} step={0.01} value={alpha} onChange={e => setAlpha(+e.target.value)} />
        </div>
      </section>
      <section className="grid tiles" aria-live="polite">
        <div className="card tile"><div className="label">Auto-merge threshold λ̂</div><div className="value">{thr > NEVER ? thr.toFixed(3) : "none"}</div>
          <div className="sub">{thr > NEVER ? "risk score at or below this merges" : `α cannot be certified with ${cal.length} calibration bugs`}</div></div>
        <div className="card tile"><div className="label">Bugs auto-merged</div><div className="value">{pct(st.merge)}</div><div className="sub">{st.k} of {st.n} held-out bugs</div></div>
        <div className="card tile"><div className="label">Incorrect automatic merges</div><div className="value">{pct(st.risk, 1)}</div><div className="sub">this split · mean over splits {near("risk")}</div></div>
        <div className="card tile"><div className="label">Incorrect among merged</div><div className="value">{st.k ? pct(st.fdr, 1) : "–"}</div>
          <div className="sub">bound α with probability {pct(1 - delta)} · mean {near("fdr")}</div></div>
      </section>
      <p className="sentence">{thr > NEVER
        ? <>On this split, Keel would merge <b>{st.k}</b> of {st.n} held-out bugs automatically, of which <b>{st.w}</b> would be incorrect. All other bugs would be sent for review with an explanation.</>
        : <>At α = {pct(alpha)}, no threshold can be certified with {cal.length} calibration bugs, so every fix is sent for review.</>}</p>
      <p className="muted" style={{ fontSize: 13, margin: "6px 0 0" }}>A single split is shown. The bound holds with probability at least {pct(1 - delta)} over the choice of calibration set; the charts below average many splits.</p>
    </>
  );
}

/** Mean behaviour over many splits, the score histogram, and the model and ablation tables. */
function Details({ data, alpha, thr }: { data: R; alpha: number; thr: number }) {
  const [metric, setMetric] = useState<Metric>("fdr");
  const ev = data.evaluation, methods = ev.methods;
  const order = ["keel_ltt", "tests_pass", "self_confidence", "uncalibrated_score"].filter(k => methods[k]);
  const ser: Series[] = order.map(k => ({ key: k, ...SERIES[k], points: methods[k].map(r => [r.alpha, r[metric]] as [number, number]), label: k.startsWith("keel") ? SERIES[k].name : "" }));
  ser.push({ key: "bound", name: "Guaranteed bound (y = α)", dash: "6 5", width: 1.5, points: ev.alphas.map(x => [x, x] as [number, number]) });
  const ymax = Math.min(1, Math.max(0.5, ...ser.flatMap(s => s.points.map(p => p[1]))) * 1.05);
  const mser: Series[] = ["keel_ltt"].filter(k => methods[k]).map(k => ({ key: k, ...SERIES[k], points: methods[k].map(r => [r.alpha, r.merge] as [number, number]), label: SERIES[k].name }));
  if (methods.oracle) mser.push({ key: "oracle", name: "Oracle (merges exactly the correct fixes)", dash: "6 5", width: 1.5, points: methods.oracle.map(r => [r.alpha, r.merge] as [number, number]) });
  return (
    <>
      <section className="grid two">
        <div className="card">
          <p className="chart-title">{metric === "risk" ? "Incorrect automatic merges as a share of all bugs" : "Incorrect share of automatic merges, compared with the bound"}</p>
          <p className="chart-sub">{data.n_bugs} bugs ({data.datasets.join(", ")}), mean over {ev.n_splits} random calibration/test splits.</p>
          <div style={{ marginBottom: 8 }}><Segmented label="Error metric" value={metric} onChange={setMetric} options={[["fdr", "Per merge"], ["risk", "Per bug"]]} /></div>
          <Chart deps={[metric, alpha, data]} draw={h => lineChart(h, ser, { label: "Empirical error versus risk level", xmax: 0.5, ymax, marker: alpha, labelRoom: 84, yticks: AXIS.filter(t => t <= ymax), xticks: AXIS })} />
          <Legend items={ser} />
          <details><summary>Show as table</summary><div className="table-scroll"><table className="data">
            <thead><tr><th>α</th>{order.map(k => <th key={k} className="num">{SERIES[k].name}</th>)}</tr></thead>
            <tbody>{ev.alphas.map((a, i) => <tr key={a}><td>{pct(a)}</td>{order.map(k => <td key={k} className="num">{pct(methods[k][i][metric], 1)}</td>)}</tr>)}</tbody>
          </table></div></details>
        </div>
        <div className="card">
          <p className="chart-title">Risk scores of selected patches</p>
          <p className="chart-sub">Held-out bugs. Patches left of the line are auto-merged.{!ev.fitted_splits && " Every patch that passed the checks was correct, so there was nothing to fit the score on: it uses hand-set weights."}</p>
          <Chart deps={[thr, data]} draw={h => histogram(h, data.slider.test, thr)} />
          <div className="legend"><span><i style={{ background: "var(--series-1)" }} />Correct (passes hidden tests)</span><span><i style={{ background: "var(--series-2)" }} />Wrong</span><span><i className="dash" />Threshold</span></div>
        </div>
      </section>

      <section className="grid two">
        <div className="card">
          <p className="chart-title">Share of bugs auto-merged</p>
          <p className="chart-sub">Higher is better, as long as the error stays under the bound. The oracle merges exactly the correct fixes.</p>
          <Chart deps={[alpha, data]} draw={h => lineChart(h, mser, { label: "Auto-merge rate versus risk level", xmax: 0.5, ymax: 1, marker: alpha, labelRoom: 84, yticks: [0, 0.25, 0.5, 0.75, 1], xticks: AXIS })} />
          <Legend items={mser} />
        </div>
        <div className="card">
          <p className="chart-title">Meta models compared <span className="muted" style={{ fontWeight: 400 }}>(α = 10%)</span></p>
          {(data.models || []).every(r => !r.merge_rate) && <p className="chart-sub">No configuration merges anything at α = 10%: the calibration splits are too small for Learn-then-Test to certify a threshold.</p>}
          <div className="table-scroll"><table className="data">
            <thead><tr><th>Models</th><th className="num">Solve@k</th><th className="num">Score AUROC</th><th className="num">Auto-merged</th><th className="num">$ / auto-merge</th></tr></thead>
            <tbody>{(data.models || []).map(r => <tr key={r.models}>
              <td>{r.models.includes("+") ? "All together" : MODEL_NAMES[r.models] || r.models}</td><td className="num">{pct(r.solve_at_k)}</td>
              <td className="num">{r.auroc == null ? "–" : r.auroc.toFixed(2)}</td><td className="num">{pct(r.merge_rate)}</td>
              <td className="num">{r.cost_per_auto_merge == null ? "–" : "$" + r.cost_per_auto_merge.toFixed(3)}</td></tr>)}</tbody>
          </table></div>
          {data.models.length === 1 && <p className="chart-sub" style={{ marginTop: 12 }}>Only {MODEL_NAMES[data.models[0].models] || data.models[0].models} has been benchmarked.{!ev.fitted_splits && " AUROC here only separates bugs where no patch passed the checks from the rest."}</p>}
          {!(data.ablations || []).some(r => r.merge_rate) ? <>
          <p className="chart-title" style={{ marginTop: 18 }}>What each signal is worth</p>
          <p className="chart-sub">Not measurable yet: nothing merges at α = 10% with or without any group of signals.</p></> : <>
          <p className="chart-title" style={{ marginTop: 18 }}>What each signal is worth</p>
          <p className="chart-sub">Auto-merge rate at α = 10% when a feature group is removed.</p>
          <div className="table-scroll"><table className="data">
            <thead><tr><th>Removed</th><th className="num">Auto-merged</th><th className="num">Error</th></tr></thead>
            <tbody>{(data.ablations || []).map(r => <tr key={r.removed}><td>{r.removed.replaceAll("_", " ")}</td><td className="num">{pct(r.merge_rate)}</td><td className="num">{pct(r.risk, 1)}</td></tr>)}</tbody>
          </table></div></>}
        </div>
      </section>
    </>
  );
}
