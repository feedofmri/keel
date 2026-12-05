import type { FastifyInstance } from "fastify";
import { one, type Db } from "../db/index.js";
import type { Env } from "../env.js";
import { randomId } from "../lib/crypto.js";
import { userApi } from "../github/client.js";
import { COOKIE, createSession, destroySession, setSessionCookie, type StoredToken } from "./sessions.js";

const STATE_COOKIE = "keel_oauth_state";
const NEXT_COOKIE = "keel_next";

/** Only ever redirect back into the app (no open redirects). */
export const safeNext = (n: unknown) => typeof n === "string" && /^\/app(\/|$)[\w\-./?=&%]*$/.test(n) && !n.includes("//") && !n.includes("..") ? n : "/app";

/** Exchange a refresh token for a new GitHub App user token. */
export function githubRefresher(env: Env) {
  return async (refreshToken: string): Promise<StoredToken | null> => {
    const r = await fetch(`${env.GITHUB_WEB_URL}/login/oauth/access_token`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
                             grant_type: "refresh_token", refresh_token: refreshToken }) });
    const t = await r.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!t.access_token) return null;
    return { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_in ? Date.now() + t.expires_in * 1000 : undefined };
  };
}

export function registerAuth(app: FastifyInstance, db: Db, env: Env) {
  const secure = env.APP_URL.startsWith("https://");
  const redirectUri = `${env.APP_URL}/auth/github/callback`;

  app.get<{ Querystring: { next?: string } }>("/auth/github/login", async (req, reply) => {
    const state = randomId(16);
    reply.setCookie(STATE_COOKIE, state, { path: "/auth", httpOnly: true, secure, sameSite: "lax", maxAge: 600 });
    reply.setCookie(NEXT_COOKIE, safeNext(req.query.next), { path: "/auth", httpOnly: true, secure, sameSite: "lax", maxAge: 600 });
    const u = new URL(`${env.GITHUB_WEB_URL}/login/oauth/authorize`);
    u.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
    u.searchParams.set("redirect_uri", redirectUri);
    u.searchParams.set("state", state);
    return reply.redirect(u.toString());
  });

  app.get<{ Querystring: { code?: string; state?: string; installation_id?: string; setup_action?: string } }>("/auth/github/callback", async (req, reply) => {
    const { code, state } = req.query;
    const expected = req.cookies[STATE_COOKIE], next = safeNext(req.cookies[NEXT_COOKIE]);
    reply.clearCookie(STATE_COOKIE, { path: "/auth" }); reply.clearCookie(NEXT_COOKIE, { path: "/auth" });
    // Installing or reconfiguring the App on github.com lands here too, with no state of ours (GitHub
    // started the flow). Never sign anyone in from that code: refresh the signed-in user's repositories,
    // or start a normal sign-in that comes back to the Repositories page.
    if (req.query.setup_action || (req.query.installation_id && !state)) {
      if (!req.user) return reply.redirect("/auth/github/login?next=%2Fapp%2Frepos");
      await db.query("update users set repos_synced_at = null where id = $1", [req.user.id]);
      return reply.redirect("/app/repos");
    }
    if (!code) return reply.redirect(req.user ? "/app" : "/login");
    if (!state || !expected || state !== expected) return reply.code(400).send("Invalid sign-in state. Please try again.");

    const r = await fetch(`${env.GITHUB_WEB_URL}/login/oauth/access_token`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: redirectUri }),
    });
    const tok = await r.json() as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string };
    if (!tok.access_token) return reply.code(400).send(`GitHub sign-in failed: ${tok.error || "no token"}`);

    const gh = await userApi<{ id: number; login: string; avatar_url: string }>(tok.access_token, "/user");
    const user = await one<{ id: string }>(db,
      `insert into users (github_id, login, avatar_url) values ($1, $2, $3)
       on conflict (github_id) do update set login = excluded.login, avatar_url = excluded.avatar_url returning id`,
      [gh.id, gh.login, gh.avatar_url]);
    const stored: StoredToken = { access_token: tok.access_token, refresh_token: tok.refresh_token,
                                  expires_at: tok.expires_in ? Date.now() + tok.expires_in * 1000 : undefined };
    const sid = await createSession(db, env.SESSION_SECRET, Number(user!.id), stored);
    setSessionCookie(reply, sid, secure);
    return reply.redirect(next);
  });

  app.post("/auth/logout", async (req, reply) => {
    const sid = req.cookies[COOKIE];
    if (sid) await destroySession(db, sid);
    reply.clearCookie(COOKIE, { path: "/" });
    return reply.send({ ok: true });
  });
}
