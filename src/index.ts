import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createRepo } from "./repo";
import {
  authAllowsGoogle,
  authAllowsLocal,
  hashPassword,
  SESSION_COOKIE,
  todayIso,
  verifyPassword
} from "./utils";
import { renderHabitsList, renderHabitsPage, renderLoginPage } from "./templates";
import type { Repo, User } from "./repo";

export type Bindings = {
  DB: D1Database;
  AUTH_PROVIDER?: string;
  DB_MODE?: string;
  ENV_MODE?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
};

type Variables = {
  repo: Repo;
  user: User | null;
  envMode: string;
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const cookieOptions = (envMode: string) => ({
  httpOnly: true,
  sameSite: "Lax" as const,
  secure: envMode === "production",
  path: "/"
});

app.use("*", async (c, next) => {
  const repo = createRepo(c.env.DB_MODE, c.env.DB);
  const envMode = (c.env.ENV_MODE ?? "production").toLowerCase();
  c.set("repo", repo);
  c.set("envMode", envMode);
  await next();
});

app.use("*", async (c, next) => {
  if (c.get("envMode") !== "development") {
    await next();
    return;
  }

  const repo = c.get("repo");
  const sessionId = getCookie(c, SESSION_COOKIE);
  const sessionUser = sessionId ? await repo.getUserBySession(sessionId) : null;
  if (!sessionUser) {
    let steve = await repo.getUserByEmail("steve@local");
    if (!steve) {
      steve = await repo.createUser({
        email: "steve@local",
        name: "Steve",
        provider: "local",
        externalId: null,
        passwordHash: null,
        passwordSalt: null
      });
    }
    const newSessionId = await repo.createSession(steve.id);
    setCookie(c, SESSION_COOKIE, newSessionId, cookieOptions(c.get("envMode")));
    c.set("user", steve);
  }

  await next();
});

app.use("*", async (c, next) => {
  if (c.get("user")) {
    await next();
    return;
  }
  const sessionId = getCookie(c, SESSION_COOKIE);
  if (sessionId) {
    const user = await c.get("repo").getUserBySession(sessionId);
    if (user) c.set("user", user);
  }
  await next();
});

const requireUser = (c: { get: (key: "user") => User | null }) => {
  const user = c.get("user");
  if (!user) throw new Error("AUTH_REQUIRED");
  return user;
};

const ensureGoogleEnv = (c: { env: Bindings }) => {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = c.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    return null;
  }
  return {
    clientId: GOOGLE_CLIENT_ID,
    clientSecret: GOOGLE_CLIENT_SECRET,
    redirectUri: GOOGLE_REDIRECT_URI
  };
};

app.get("/", async (c) => {
  const user = c.get("user");
  const allowLocal = authAllowsLocal(c.env.AUTH_PROVIDER);
  const allowGoogle = authAllowsGoogle(c.env.AUTH_PROVIDER);
  if (!user) {
    return c.html(
      renderLoginPage({
        allowLocal,
        allowGoogle,
        message: c.get("envMode") === "development" ? "Dev mode: auto-login is enabled." : undefined
      })
    );
  }
  const habits = await c.get("repo").listHabits(user.id, todayIso());
  return c.html(renderHabitsPage(user, habits));
});

app.get("/login", (c) => {
  if (c.get("user")) return c.redirect("/");
  return c.html(
    renderLoginPage({
      allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
      allowGoogle: authAllowsGoogle(c.env.AUTH_PROVIDER)
    })
  );
});

app.post("/auth/local/login", async (c) => {
  if (!authAllowsLocal(c.env.AUTH_PROVIDER)) return c.notFound();
  const body = await c.req.parseBody();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const user = await c.get("repo").getUserByEmail(email);
  if (!user || !user.passwordHash || !user.passwordSalt) {
    return c.html(
      renderLoginPage({
        allowLocal: true,
        allowGoogle: authAllowsGoogle(c.env.AUTH_PROVIDER),
        message: "Invalid login. Try again."
      }),
      401
    );
  }
  const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
  if (!valid) {
    return c.html(
      renderLoginPage({
        allowLocal: true,
        allowGoogle: authAllowsGoogle(c.env.AUTH_PROVIDER),
        message: "Invalid login. Try again."
      }),
      401
    );
  }
  const sessionId = await c.get("repo").createSession(user.id);
  setCookie(c, SESSION_COOKIE, sessionId, cookieOptions(c.get("envMode")));
  return c.redirect("/");
});

app.post("/auth/local/signup", async (c) => {
  if (!authAllowsLocal(c.env.AUTH_PROVIDER)) return c.notFound();
  const body = await c.req.parseBody();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) {
    return c.html(
      renderLoginPage({
        allowLocal: true,
        allowGoogle: authAllowsGoogle(c.env.AUTH_PROVIDER),
        message: "Email and password are required."
      }),
      400
    );
  }
  const existing = await c.get("repo").getUserByEmail(email);
  if (existing) {
    return c.html(
      renderLoginPage({
        allowLocal: true,
        allowGoogle: authAllowsGoogle(c.env.AUTH_PROVIDER),
        message: "Account already exists. Log in instead."
      }),
      409
    );
  }
  const { hash, salt } = await hashPassword(password);
  const name = email.split("@")[0] || "Friend";
  const user = await c.get("repo").createUser({
    email,
    name,
    provider: "local",
    externalId: null,
    passwordHash: hash,
    passwordSalt: salt
  });
  const sessionId = await c.get("repo").createSession(user.id);
  setCookie(c, SESSION_COOKIE, sessionId, cookieOptions(c.get("envMode")));
  return c.redirect("/");
});

app.get("/auth/google", async (c) => {
  if (!authAllowsGoogle(c.env.AUTH_PROVIDER)) return c.notFound();
  const googleEnv = ensureGoogleEnv(c);
  if (!googleEnv) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "Google OAuth is not configured."
      }),
      500
    );
  }
  const state = crypto.randomUUID();
  setCookie(c, "oauth_state", state, cookieOptions(c.get("envMode")));
  const params = new URLSearchParams({
    client_id: googleEnv.clientId,
    redirect_uri: googleEnv.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account"
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
});

app.get("/auth/google/callback", async (c) => {
  if (!authAllowsGoogle(c.env.AUTH_PROVIDER)) return c.notFound();
  const googleEnv = ensureGoogleEnv(c);
  if (!googleEnv) return c.notFound();
  const state = c.req.query("state");
  const code = c.req.query("code");
  const storedState = getCookie(c, "oauth_state");
  if (!state || !code || !storedState || storedState !== state) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "OAuth state mismatch. Try again."
      }),
      400
    );
  }

  deleteCookie(c, "oauth_state", cookieOptions(c.get("envMode")));

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: googleEnv.clientId,
      client_secret: googleEnv.clientSecret,
      redirect_uri: googleEnv.redirectUri,
      grant_type: "authorization_code",
      code
    }).toString()
  });

  if (!tokenRes.ok) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "Google token exchange failed."
      }),
      502
    );
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "Missing access token from Google."
      }),
      502
    );
  }

  const profileRes = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    }
  );
  if (!profileRes.ok) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "Failed to load Google profile."
      }),
      502
    );
  }

  const profile = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
  };
  if (!profile.sub || !profile.email) {
    return c.html(
      renderLoginPage({
        allowLocal: authAllowsLocal(c.env.AUTH_PROVIDER),
        allowGoogle: true,
        message: "Google profile incomplete."
      }),
      502
    );
  }

  const repo = c.get("repo");
  let user = await repo.getUserByProviderId("google", profile.sub);
  if (!user) {
    const existingByEmail = await repo.getUserByEmail(profile.email);
    if (existingByEmail) {
      await repo.updateUserProvider(existingByEmail.id, "google", profile.sub);
      user = { ...existingByEmail, provider: "google", externalId: profile.sub };
    } else {
      user = await repo.createUser({
        email: profile.email,
        name: profile.name ?? "Friend",
        provider: "google",
        externalId: profile.sub,
        passwordHash: null,
        passwordSalt: null
      });
    }
  }

  const sessionId = await repo.createSession(user.id);
  setCookie(c, SESSION_COOKIE, sessionId, cookieOptions(c.get("envMode")));
  return c.redirect("/");
});

app.post("/logout", async (c) => {
  const sessionId = getCookie(c, SESSION_COOKIE);
  if (sessionId) {
    await c.get("repo").deleteSession(sessionId);
  }
  deleteCookie(c, SESSION_COOKIE, cookieOptions(c.get("envMode")));
  return c.redirect("/");
});

app.get("/partials/habits", async (c) => {
  try {
    const user = requireUser(c);
    const habits = await c.get("repo").listHabits(user.id, todayIso());
    return c.html(renderHabitsList(habits));
  } catch (error) {
    return c.notFound();
  }
});

app.post("/habits", async (c) => {
  try {
    const user = requireUser(c);
    const body = await c.req.parseBody();
    const name = String(body.name ?? "").trim();
    if (!name) {
      const habits = await c.get("repo").listHabits(user.id, todayIso());
      return c.html(renderHabitsList(habits), 400);
    }
    await c.get("repo").createHabit(user.id, name);
    const habits = await c.get("repo").listHabits(user.id, todayIso());
    return c.html(renderHabitsList(habits));
  } catch (error) {
    return c.notFound();
  }
});

app.post("/habits/:id/toggle", async (c) => {
  try {
    const user = requireUser(c);
    const habitId = c.req.param("id");
    const date = todayIso();
    await c.get("repo").toggleHabit(user.id, habitId, date);
    const habits = await c.get("repo").listHabits(user.id, date);
    return c.html(renderHabitsList(habits));
  } catch (error) {
    return c.notFound();
  }
});

export default app;
