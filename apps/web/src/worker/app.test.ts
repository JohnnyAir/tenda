import { describe, expect, it } from "vitest";
import { createApp } from "./index.js";

const mockEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/tenda",
  BETTER_AUTH_SECRET: "test-secret-that-is-long-enough-123456",
  BETTER_AUTH_URL: "http://localhost:5173",
};

describe("Tenda Worker API", () => {
  it("returns ok from /api/health without a live database", async () => {
    const app = createApp();
    const res = await app.request("/api/health", undefined, mockEnv);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("tenda-worker");
  });

  it("returns 503 on protected routes when DATABASE_URL is not configured", async () => {
    const app = createApp();
    const res = await app.request("/api/accounts", undefined, {
      DATABASE_URL: "",
      BETTER_AUTH_SECRET: "",
      BETTER_AUTH_URL: "",
    });
    expect(res.status).toBe(503);
  });

  it("returns 503 on /api/auth/* when env vars are missing", async () => {
    const app = createApp();
    const res = await app.request("/api/auth/get-session", undefined, {
      DATABASE_URL: "",
      BETTER_AUTH_SECRET: "",
      BETTER_AUTH_URL: "",
    });
    expect(res.status).toBe(503);
  });
});
