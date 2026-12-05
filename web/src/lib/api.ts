import type {
  Account, ActivityEvent, CalibrationRow, SharedCalibrationInfo, Defaults, Detection, Installation, Me, Overview, RepoPayload, RepoSummary,
  KeysApplied, RunDetail, RunFilter, RunRow, SavedKey, SetupSettings, Usage,
} from "./types";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(path, { credentials: "same-origin", ...init,
    headers: { "Content-Type": "application/json", "x-keel": "1", ...(init.headers || {}) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, (data as { error?: string }).error || `Request failed (${r.status})`);
  return data as T;
}
const repoPath = (full: string) => `/api/repos/${full.split("/").map(encodeURIComponent).join("/")}`;
const qs = (o: object) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== "") p.set(k, String(v)); }); const s = p.toString(); return s ? `?${s}` : ""; };
const post = (body: unknown = {}) => ({ method: "POST", body: JSON.stringify(body) });

export const api = {
  async me(): Promise<Me> {
    try { return await http<Me>("/api/me"); } catch { return { user: null, configured: false, installUrl: "#" }; }
  },
  async signOut(): Promise<void> {
    await http("/auth/logout", post()).catch(() => undefined);
  },

  // repositories
  async repos(): Promise<{ repos: RepoSummary[]; installations: Installation[] }> {
    return http("/api/repos");
  },
  repo: (full: string): Promise<RepoPayload> => http(repoPath(full)),
  async detect(full: string): Promise<Detection> {
    return (await http<{ detection: Detection }>(`${repoPath(full)}/detect`)).detection;
  },
  async setup(full: string, s: SetupSettings): Promise<{ pr: { number: number; url: string }; secretsStored: string[]; fromAccount: string[] }> {
    return http(`${repoPath(full)}/setup`, post(s));
  },
  async action(full: string, action: "fix" | "pause" | "resume" | "disconnect"): Promise<void> {
    await http(`${repoPath(full)}/${action}`, post());
  },

  // runs and insights
  overview: (): Promise<Overview> => http("/api/overview"),
  runs: (f: RunFilter = {}): Promise<{ runs: RunRow[]; next: number | null }> => http(`/api/runs${qs(f)}`),
  async run(id: number): Promise<RunDetail> {
    return (await http<{ run: RunDetail }>(`/api/runs/${id}`)).run;
  },
  async feedback(id: number, wrong: boolean): Promise<void> {
    await http(`/api/runs/${id}/feedback`, post({ wrong }));
  },
  usage: (days: number): Promise<Usage> => http(`/api/usage?days=${days}`),
  sharedCalibration: (): Promise<SharedCalibrationInfo> => http("/api/calibration/shared"),
  async calibration(): Promise<CalibrationRow[]> {
    return (await http<{ repos: CalibrationRow[] }>("/api/calibration")).repos;
  },
  async activity(repo?: string): Promise<ActivityEvent[]> {
    return (await http<{ events: ActivityEvent[] }>(`/api/activity${qs({ repo })}`)).events;
  },

  // account
  async defaults(): Promise<Defaults> {
    return (await http<{ defaults: Defaults }>("/api/settings")).defaults;
  },
  async saveDefaults(d: Defaults): Promise<void> {
    await http("/api/settings", { method: "PUT", body: JSON.stringify({ defaults: d }) });
  },
  async savedKeys(): Promise<SavedKey[]> {
    return (await http<{ keys: SavedKey[] }>("/api/settings/keys")).keys;
  },
  // An empty value removes that key.
  async saveKeys(keys: Record<string, string>): Promise<void> {
    await http("/api/settings/keys", { method: "PUT", body: JSON.stringify({ keys }) });
  },
  async applyKeys(): Promise<KeysApplied> {
    return http("/api/settings/keys/apply", post());
  },
  account: (): Promise<Account> => http("/api/account"),
  async revokeOtherSessions(): Promise<number> {
    return (await http<{ revoked: number }>("/api/account/sessions/revoke-others", post())).revoked;
  },
  async deleteAccount(confirm: string): Promise<void> {
    await http("/api/account", { method: "DELETE", body: JSON.stringify({ confirm }) });
  },
};
