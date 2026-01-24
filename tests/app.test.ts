import { describe, expect, it } from "vitest";
import { addCookie, createEnv, extractCookie, formRequest, request } from "./helpers";
import { SESSION_COOKIE } from "../src/utils";

describe("app routes", () => {
  it("renders login page", async () => {
    const env = createEnv({ AUTH_PROVIDER: "local", ENV_MODE: "production" });
    const response = await request("http://localhost/", undefined, env);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain("Habit Tracker");
    expect(html).toContain("Local account");
  });

  it("signs up and creates a habit", async () => {
    const env = createEnv({ AUTH_PROVIDER: "local", ENV_MODE: "production" });
    const signupRes = await request(
      formRequest("http://localhost/auth/local/signup", {
        email: "mira@local",
        password: "password123"
      }),
      undefined,
      env
    );

    const cookie = extractCookie(signupRes, SESSION_COOKIE);
    expect(signupRes.status).toBe(302);
    expect(cookie).not.toBeNull();

    const habitRes = await request(
      addCookie(formRequest("http://localhost/habits", { name: "Stretch" }), cookie),
      undefined,
      env
    );
    const habitHtml = await habitRes.text();
    expect(habitHtml).toContain("Stretch");
  });

  it("toggles a habit via HTMX", async () => {
    const env = createEnv({ AUTH_PROVIDER: "local", ENV_MODE: "production" });
    const signupRes = await request(
      formRequest("http://localhost/auth/local/signup", {
        email: "lee@local",
        password: "password123"
      }),
      undefined,
      env
    );
    const cookie = extractCookie(signupRes, SESSION_COOKIE);
    const habitRes = await request(
      addCookie(formRequest("http://localhost/habits", { name: "Journal" }), cookie),
      undefined,
      env
    );
    const habitHtml = await habitRes.text();
    const match = habitHtml.match(/\/habits\/(.+?)\/toggle/);
    expect(match).not.toBeNull();
    if (!match) return;
    const habitId = match[1];

    const toggleRes = await request(
      addCookie(
        new Request(`http://localhost/habits/${habitId}/toggle`, { method: "POST" }),
        cookie
      ),
      undefined,
      env
    );
    const toggleHtml = await toggleRes.text();
    expect(toggleHtml).toContain("Done");
  });

  it("auto-logins steve in development", async () => {
    const env = createEnv({ ENV_MODE: "development", AUTH_PROVIDER: "local" });
    const response = await request("http://localhost/", undefined, env);
    const html = await response.text();
    expect(html).toContain("Hello Steve");
  });
});
