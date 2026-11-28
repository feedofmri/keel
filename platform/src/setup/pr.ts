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
    owner, repo, head: BRANCH, base: baseBranch, title: "Set up Keel: calibrated labels for automated fixes", body });
  return { number: pr.number, url: pr.html_url };
}

const METHOD_TEXT: Record<string, string> = {
  ltt: "Learn-then-Test on test labels",
  noisy: "Learn-then-Test corrected by a human audit",
  crc: "conformal risk control, legacy",
};

export function setupPRBody(appUrl: string, alpha: number, method: string, autoMerge: boolean): string {
  return `This pull request adds **Keel** to the repository.

When CI fails (or someone with write access comments \`/keel fix\`), Keel:
1. generates candidate fixes with the models configured for this repository,
2. scores every patch,
3. compares the score with a calibrated threshold and labels the fix **AUTO-MERGE** or **NEEDS REVIEW**, adding **LIKELY WRONG** when the score falls in the calibrated reject tier.

**Policy:** risk level α = ${Math.round(alpha * 100)}% (${METHOD_TEXT[method] || method}), ${autoMerge ? "AUTO-MERGE PRs may be merged automatically once this repository has its own calibration" : "labels only, nothing is merged automatically"}.

Files added:
- \`.github/workflows/keel.yml\`: runs Keel on your own GitHub runners
- \`.keel.toml\`: the policy above, editable any time

**Calibration:** this repository has no calibration of its own yet, so Keel labels fixes but does not merge any automatically. A guarantee measured on other projects does not carry over to this one. To enable automatic merges, build a calibration from labelled fixes in this repository (\`keel calibrate --repo owner/name\`) and set \`calibration\` in \`.keel.toml\`.

**One repository setting is needed** so Keel can open its fix pull requests: Settings → Actions → General →
Workflow permissions → tick **Allow GitHub Actions to create and approve pull requests**, then Save.

Merge this PR to activate Keel. Manage it at ${appUrl}/app.

---
_Opened by [Keel](${appUrl}), a research prototype for certified patch acceptance._`;
}
