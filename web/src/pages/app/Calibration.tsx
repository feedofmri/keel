import { Link } from "react-router-dom";
import { Empty, Loading } from "../../components/app/Empty";
import { PageHead } from "../../components/PageHead";
import { useAsync } from "../../hooks/useAsync";
import { useTitle } from "../../hooks/useTitle";
import { api } from "../../lib/api";
import { pct } from "../../lib/conformal";
import { repoPath } from "../../lib/format";
import { METHOD_LABEL } from "../../lib/types";

export default function Calibration() {
  useTitle("Calibration · Keel");
  const { data, error } = useAsync(() => api.calibration(), []);
  return (
    <>
      <PageHead title="Calibration" sub="Whether each repository can merge automatically, and how its observed error compares with its risk level." />
      <div className="grid2">
        <div className="panel-box">
          <h3>Each repository needs its own calibration</h3>
          <p className="p-small">A guarantee holds only for fixes that resemble the calibration set. One measured on a benchmark or on another project does not carry over, so Keel never uses it to merge here. Until a repository has a calibration built for it, Keel labels fixes and merges none. <Link to="/docs/calibration">How to build one →</Link></p>
        </div>
        <div className="panel-box">
          <h3>How to read this</h3>
          <p className="p-small">LTT and LTT + audit bound the share of merged fixes that are wrong. CRC (legacy) bounds wrong merges among all runs. Wrong here means reverted or marked incorrect by a maintainer, which also misses some wrong fixes. Small samples vary a lot, so judge the rate after several dozen runs.</p>
        </div>
      </div>

      <div className="section-h"><h2>Repositories</h2></div>
      {error ? <p className="err">{error}</p> : !data ? <Loading /> : !data.length ? (
        <Empty title="No connected repositories yet" actions={<Link className="btn primary" to="/app/repos">Set up a repository</Link>}>The observed error rate is shown once a repository has completed runs.</Empty>
      ) : (
        <div className="table-scroll"><table className="data">
          <thead><tr><th>Repository</th><th>Policy</th><th className="num">Runs</th><th className="num">Auto-merged</th><th className="num">Likely wrong</th><th className="num">Wrong</th><th>Observed vs α</th><th>Status</th></tr></thead>
          <tbody>{data.map(r => {
            const observed = r.method !== "crc" ? (r.auto_merged ? r.wrong / r.auto_merged : 0) : (r.runs ? r.wrong / r.runs : 0);
            const own = r.calibration_ref && r.calibration_ref !== "none" && r.calibration_ref !== "shared-v1";
            const over = observed > r.alpha, few = r.runs < 20;
            return (
              <tr key={r.repo}>
                <td><Link to={repoPath(r.repo)}>{r.repo}</Link><div className="muted" style={{ fontSize: 12 }}>{own ? r.calibration_ref : "no calibration of its own: labels only"}{r.n_calibration ? ` · n = ${r.n_calibration}` : ""}{r.n_audit ? ` · ${r.n_audit} audited` : ""}{r.certified === false ? " · not certified" : ""}</div></td>
                <td>α {pct(r.alpha)} · {METHOD_LABEL[r.method] || r.method}</td>
                <td className="num">{r.runs}</td><td className="num">{r.auto_merged}</td><td className="num">{r.likely_wrong ?? 0}</td><td className="num">{r.wrong}</td>
                <td style={{ minWidth: 160 }}>{pct(observed, 1)} of {pct(r.alpha)}<div className={`share${over ? " over" : ""}`}><i style={{ width: `${Math.min(100, (observed / r.alpha) * 100)}%` }} /></div></td>
                <td>{!r.runs ? <span className="muted">no runs yet</span> : over ? <span style={{ color: "var(--wrong)" }}>{few ? "over, few runs" : "over budget"}</span> : <span className="ok-text">{few ? "within, few runs" : "within budget"}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <p className="p-small" style={{ marginTop: 20 }}>A repository that stays over budget suggests its fixes are not comparable to the calibration set. Lower α, or recalibrate on its own labelled history.</p>
    </>
  );
}
