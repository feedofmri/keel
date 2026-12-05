import { generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { safeNext } from "../src/auth/github.js";
import { loadEnv } from "../src/env.js";

// Request handling that needs no database: found by testing the live site.
describe("HTTP edges", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const env = loadEnv({ DATABASE_URL: "postgres://u:p@127.0.0.1:1/db", SESSION_SECRET: "s".repeat(40), NODE_ENV: "test", APP_URL: "https://keel.example",
      GITHUB_APP_ID: "1", GITHUB_CLIENT_ID: "Iv1.x", GITHUB_CLIENT_SECRET: "s", GITHUB_PRIVATE_KEY: privateKey, GITHUB_WEBHOOK_SECRET: "wh",
      OIDC_AUDIENCE: "keel.example", RATE_LIMIT: "on" } as any);
    app = await buildApp({ query: async () => ({ rows: [] }) } as any, env);
  });
  afterAll(async () => { await app?.close(); });

  it("counts sign-in separately from browsing, and says why when it refuses", async () => {
    const ip = { "x-forwarded-for": "203.0.113.5" };
    for (let i = 0; i < 40; i++) await app.inject({ url: "/healthz", headers: ip });
    expect((await app.inject({ url: "/auth/github/login", headers: ip })).statusCode).toBe(302);
    for (let i = 0; i < 29; i++) await app.inject({ url: "/auth/github/login", headers: ip });
    const refused = await app.inject({ url: "/auth/github/login", headers: ip });
    expect(refused.statusCode).toBe(429);
    expect(refused.json().error).toMatch(/Too many requests\. Try again in \d+ seconds/);
  });

  it("answers malformed JSON with a client error", async () => {
    const r = await app.inject({ method: "POST", url: "/api/runs", headers: { "content-type": "application/json" }, payload: "{not json" });
    expect(r.statusCode).toBe(400);
  });

  it("sends plain http visitors to https", async () => {
    const r = await app.inject({ url: "/results?x=1", headers: { "x-forwarded-proto": "http" } });
    expect(r.statusCode).toBe(301);
    expect(r.headers.location).toBe("https://keel.example/results?x=1");
    expect((await app.inject({ url: "/healthz", headers: { "x-forwarded-proto": "https" } })).statusCode).toBe(200);
  });

  it("only returns into the app after sign-in", () => {
    expect(safeNext("/app/runs?x=1")).toBe("/app/runs?x=1");
    for (const bad of ["//evil.example", "https://evil.example", "/app/../evil", "/results"]) expect(safeNext(bad)).toBe("/app");
  });
});
