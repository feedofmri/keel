// Open (or refresh) the single setup pull request Keel makes in a repository.

type Octo = { request: (route: string, params?: Record<string, unknown>) => Promise<{ data: any }> };

const BRANCH = "keel/setup";

export async function openSetupPR(octo: Octo, owner: string, repo: string, baseBranch: string,
                                  files: Record<string, string>, body: string): Promise<{ number: number; url: string }> {
  const { data: base } = await octo.request("GET /repos/{owner}/{repo}/git/ref/{ref}", { owner, repo, ref: `heads/${baseBranch}` });
  try {
    await octo.request("POST /repos/{owner}/{repo}/git/refs", { owner, repo, ref: `refs/heads/${BRANCH}`, sha: base.object.sha });
  } catch {
    await octo.request("PATCH /repos/{owner}/{repo}/git/refs/{ref}", { owner, repo, ref: `heads/${BRANCH}`, sha: base.object.sha, force: true });
  }
  for (const [path, content] of Object.entries(files)) {
    let sha: string | undefined;
    try {
      const { data } = await octo.request("GET /repos/{owner}/{repo}/contents/{path}", { owner, repo, path, ref: BRANCH });
      sha = data.sha;
    } catch { sha = undefined; }
    await octo.request("PUT /repos/{owner}/{repo}/contents/{path}", {
      owner, repo, path, branch: BRANCH, sha, message: `Keel: add ${path}`,
      content: Buffer.from(content, "utf8").toString("base64") });
  }
  const { data: open } = await octo.request("GET /repos/{owner}/{repo}/pulls", { owner, repo, head: `${owner}:${BRANCH}`, state: "open" });
  if (open.length) return { number: open[0].number, url: open[0].html_url };
  const { data: pr } = await octo.request("POST /repos/{owner}/{repo}/pulls", {
    owner, repo, head: BRANCH, base: baseBranch, title: "Set up Keel: trustworthy auto-repair for failing tests", body });
  return { number: pr.number, url: pr.html_url };
}

const MODEL_NAMES: Record<string, string> = { "muse-spark": "Muse Spark", "muse-spark-open": "Muse Spark Open", "muse-glimmer": "Muse Glimmer" };

export function setupPRBody(appUrl: string, alpha: number, autoMerge: boolean, calibration: { n: number; source: string } | null,
                            models: string[]): string {
  const names = models.map(m => MODEL_NAMES[m] || m);
  const generators = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  const attacker = models.includes("muse-spark") ? MODEL_NAMES["muse-spark"] : names[0];   // as written to .keel.toml
  return `This pull request adds **Keel** to the repository.

When CI fails (or someone with write access comments \`/keel fix\`), Keel:
1. generates candidate fixes with Meta's ${generators},
2. attacks them with new tests written by ${attacker},
3. scores every patch and opens a pull request labelled **AUTO-MERGE** or **NEEDS REVIEW**.

**Policy:** risk level α = ${Math.round(alpha * 100)}% (Learn-then-Test), ${autoMerge ? "AUTO-MERGE PRs are merged automatically" : "labels only, nothing is merged automatically"}.

Files added:
- \`.github/workflows/keel.yml\`: runs Keel on your own GitHub runners
- \`.keel.toml\`: the policy above, editable any time
${calibration ? `- \`.keel/calibration.json\`: the shared calibration (${calibration.n} held-out bugs, ${calibration.source}) that sets the merge threshold\n` : ""}
${calibration ? "" : "**Calibration:** no shared calibration has been published yet, so Keel will label fixes but will not merge any automatically. A later settings pull request adds the calibration once it is available.\n"}
**One repository setting is needed** so Keel can open its fix pull requests: Settings → Actions → General →
Workflow permissions → tick **Allow GitHub Actions to create and approve pull requests**, then Save.
${autoMerge ? `
**Automatic merging also needs** Settings → General → **Allow auto-merge**, and a branch protection rule on the default branch that requires a status check.
` : ""}
**CI on Keel's fix pull requests may wait for approval.** They are opened with the repository's Actions token, so GitHub can hold
their workflows until a maintainer presses **Approve workflows to run**. Auto-merge waits until then.

Merge this PR to activate Keel. Manage it at ${appUrl}/app.

---
_Opened by [Keel](${appUrl})._`;
}
