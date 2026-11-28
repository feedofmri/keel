import { Link } from "react-router-dom";
import { Code } from "../../components/Page";
import { useTitle } from "../../hooks/useTitle";
import { DocHead } from "../../layouts/DocsLayout";

export default function Reproduce() {
  useTitle("Reproduce the Thesis · Keel Docs");
  return (
    <div className="prose">
      <DocHead group="Reference" title="Reproduce the thesis" lead="Three labels for every agent patch on SWE-bench Verified, then the experiments for RQ1, RQ3 and RQ4. Run the oracles in order: each step reads what the previous one wrote." />
      <h2>0 · Try it on simulated data</h2>
      <p>No downloads. Simulated records have a known ground truth and are always marked; they test the method, not the claim.</p>
      <Code lang="shell">{`keel eval simulate --n 1500 --eps-fc 0.3 --out results/sim/noisy.jsonl
keel eval thesis results/sim/noisy.jsonl --out-dir results/thesis-sim`}</Code>

      <h2>1 · Oracle 1: original tests</h2>
      <p>Published leaderboard submissions already carry the official harness result. Any machine, a few minutes, no credentials.</p>
      <Code lang="shell">{`keel eval instances --out results/verified.jsonl
keel eval fetch 20250807_openhands_gpt5 20241202_agentless-1.5_claude-3.5-sonnet-20241022 \\
    --instances results/verified.jsonl --out data/submissions
keel eval submission data/submissions/20250807_openhands_gpt5 \\
    --instances results/verified.jsonl --out-dir results/agents`}</Code>
      <p>Expect OpenHands + GPT-5 to report 499 patches and 359 resolved. <code>fetch</code> warns if the README and <code>results.json</code> disagree.</p>

      <h2>2 · Oracle 2: SWE-ABS strengthened tests</h2>
      <p>Docker on x86-64 with about 16 GB of memory and 120 GB of free disk. Start with a 20-instance pilot.</p>
      <Code lang="shell">{`keel eval docker-check
keel eval abs-docker-build
keel eval abs-run --docker --models-root data/submissions --models 20250807_openhands_gpt5 --run-id pilot --pilot 20
keel eval abs-labels results/agents/20250807_openhands_gpt5.jsonl --results-dir results/sweabs --run-id pilot`}</Code>
      <p>No such machine? Run the <em>Oracle 2 – SWE-ABS (batched)</em> workflow from the Actions tab: it splits the instances into batches (<code>--batch i/N</code>) across GitHub's runners and merges them with <code>abs-labels --run-id batch-0,batch-1,…</code>. It is experimental because runners have little disk.</p>
      <p>Check before the full run: <code>abs_pass_but_orig_fail</code> near 0, <code>missing</code> = 0, and at least 5% of resolved patches flipped to wrong. A flipped patch is a <em>potential</em> silent failure until a person confirms it.</p>

      <h2>3 · Oracle 3: human audit</h2>
      <p>A random quarter of issues, chosen by a hash of the issue identifier, never by score or by disagreement. Rater 1 labels every item, rater 2 about 30%; disagreements are adjudicated. Test results and agent names are hidden.</p>
      <Code lang="shell">{`keel eval audit-export results/agents/20250807_openhands_gpt5.jsonl --instances results/verified.jsonl --out results/audit
keel eval audit-status --audit results/audit
keel eval audit-import results/agents/20250807_openhands_gpt5.jsonl --audit results/audit`}</Code>
      <p>Labels are usable at Cohen's κ ≥ 0.6. For two ratings of every item, export with <code>--double-frac 1.0</code> (about twice the hours). "Unsure" counts as wrong; rerun with <code>--unsure-as-missing</code> for the sensitivity analysis. Do not change <code>--audit-frac</code> or the salt after exporting.</p>

      <h2>4 · Experiments</h2>
      <Code lang="shell">{`keel eval labels-status results/agents/20250807_openhands_gpt5.jsonl
keel eval thesis results/agents/20250807_openhands_gpt5.jsonl --out-dir results/thesis/openhands \
    --web-out web/public/data/thesis.json --agent "OpenHands + GPT-5"`}</Code>
      <p>Writes the RQ1 inflation table, the RQ3 comparison of plain LTT with variants A and B and the cfBH baseline, and the RQ4 audit-budget curve, as Markdown and SVG. Variant A needs Oracles 1 and 3; variant B needs 2 and 3; RQ1 runs with 1 and 2 alone.</p>
      <p className="callout warn">Keep a dated entry for every run (command, commit, output folder) in <code>docs/experiment-log.md</code>. Full details are in <a href="https://github.com/feedofmri/keel/blob/main/docs/thesis-gap1.md">docs/thesis-gap1.md</a>. Results appear on the <Link to="/results">Results</Link> page once they exist.</p>
    </div>
  );
}
