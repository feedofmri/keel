import { many, type Db } from "../db/index.js";
import { githubConfigured, type Env } from "../env.js";
import { installationOctokit } from "./client.js";

/**
 * Webhooks can be missed (a wrong secret, an outage), and GitHub keeps failed deliveries only for a
 * few days. Ask GitHub what became of the newest fix pull requests Keel still believes are open.
 */
export async function reconcilePulls(db: Db, env: Env, limit = 50): Promise<{ checked: number; merged: number; closed: number; failed: number }> {
  const found = { checked: 0, merged: 0, closed: 0, failed: 0 };
  if (!githubConfigured(env)) return found;
  const open = await many<{ repo_id: string; full_name: string; installation: string; pr_number: number }>(db, `
    select rp.id as repo_id, rp.full_name, i.github_installation_id as installation, r.pr_number
      from runs r join repos rp on rp.id = r.repo_id join installations i on i.id = rp.installation_id
      left join outcomes o on o.run_id = r.id
     where r.pr_number is not null and o.merged_at is null and o.closed_at is null and not i.suspended
     group by rp.id, rp.full_name, i.github_installation_id, r.pr_number
     order by max(r.id) desc limit $1`, [limit]);
  for (const p of open) {
    try {
      const [owner, repo] = p.full_name.split("/");
      const octo = await installationOctokit(env, Number(p.installation));
      const { data } = await octo.request("GET /repos/{owner}/{repo}/pulls/{pull_number}", { owner, repo, pull_number: p.pr_number });
      found.checked++;
      if (data.state !== "closed") continue;
      const column = data.merged_at ? "merged_at" : "closed_at";   // one of two fixed names, never input
      await db.query(`insert into outcomes (run_id, ${column}) select id, $3::timestamptz from runs where repo_id = $1 and pr_number = $2
                      on conflict (run_id) do update set ${column} = excluded.${column}`, [p.repo_id, p.pr_number, data.merged_at || data.closed_at]);
      if (data.merged_at) found.merged++; else found.closed++;
    } catch { found.failed++; }   // a deleted pull request or lost access must not stop the others
  }
  return found;
}
