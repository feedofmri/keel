import { Link } from "react-router-dom";
import { Empty, Loading } from "../../components/app/Empty";
import { PageHead } from "../../components/PageHead";
import { useAsync } from "../../hooks/useAsync";
import { useTitle } from "../../hooks/useTitle";
import { api } from "../../lib/api";
import { pct } from "../../lib/conformal";
import { repoPath } from "../../lib/format";

export default function Calibration() {
  useTitle("Calibration · Keel");
  const { data, error } = useAsync(() => api.calibration(), []);
  // The calibration this platform actually delivers, not the benchmark's calibration/test split.
  const shared = useAsync(() => api.sharedCalibration(), []);
  return (
    <>
      <PageHead title="Calibration" sub="The observed share of incorrect AUTO-MERGE fixes in each repository, compared with its configured risk level." />
      <div className="grid2">
        <div className="panel-box">
          <h3>Shared calibration · shared-v1</h3>
          <p className="p-small">{shared.data ? (shared.data.available
            ? <>{shared.data.n} calibration bugs from {shared.data.source}.</> : "No shared calibration is published here.")
            : shared.error ? "Could not load the shared calibration." : "Loading…"}</p>
          <p className="p-small" style={{ marginTop: 8 }}>New repositories start here. Build your own from your history for a closer match. <Link to="/docs/calibration">How →</Link></p>
        </div>
        <div className="panel-box">
          <h3>How to read this</h3>
          <p className="p-small">Incorrect fixes divided by all merged fixes labelled AUTO-MERGE, whether GitHub or a person merged them, should be at or below α. Small samples vary considerably, so assess the rate after several dozen merges.</p>
        </div>
      </div>

      <div className="section-h"><h2>Repositories</h2></div>
      {error ? <p className="err">{error}</p> : !data ? <Loading /> : !data.length ? (
        <Empty title="No connected repositories yet" actions={<Link className="btn primary" to="/app/repos">Set up a repository</Link>}>The observed error rate is shown once a repository has completed runs.</Empty>
      ) : (
        <div className="table-scroll"><table className="data">
          <thead><tr><th>Repository</th><th>Policy</th><th className="num">Runs</th><th className="num">Merged AUTO-MERGE</th><th className="num">Wrong</th><th>Observed vs α</th><th>Status</th></tr></thead>
          <tbody>{data.map(r => {
            const observed = r.merged ? r.wrong / r.merged : 0;
            const over = observed > r.alpha, few = r.merged < 20;
            return (
              <tr key={r.repo}>
                <td><Link to={repoPath(r.repo)}>{r.repo}</Link><div className="muted" style={{ fontSize: 12 }}>{r.calibration_ref}{r.n_calibration ? ` · n = ${r.n_calibration}` : ""}</div></td>
                <td>α {pct(r.alpha)}</td>
                <td className="num">{r.runs}</td><td className="num">{r.merged}</td><td className="num">{r.wrong}</td>
                <td style={{ minWidth: 160 }}>{pct(observed, 1)} of {pct(r.alpha)}<div className={`share${over ? " over" : ""}`}><i style={{ width: `${Math.min(100, (observed / r.alpha) * 100)}%` }} /></div></td>
                <td>{!r.runs ? <span className="muted">no runs yet</span> : !r.merged ? <span className="muted">nothing merged yet</span> : over ? <span style={{ color: "var(--wrong)" }}>{few ? "over, few merges" : "over budget"}</span> : <span className="ok-text">{few ? "within, few merges" : "within budget"}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <p className="p-small" style={{ marginTop: 20 }}>A repository that remains over budget indicates that its bugs are not comparable to the calibration bugs. Lower α or recalibrate on its own history.</p>
    </>
  );
}
