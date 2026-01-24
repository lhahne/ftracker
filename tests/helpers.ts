import app from "../src/index";
import type { Bindings } from "../src/index";

export const createEnv = (overrides: Partial<Bindings> = {}): Bindings => ({
  DB: undefined as unknown as D1Database,
  AUTH_PROVIDER: "local",
  DB_MODE: "mock",
  ENV_MODE: "production",
  ...overrides
});

export const request = async (
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  env: Bindings
) => app.request(input, init, env);

export const formRequest = (
  url: string,
  body: Record<string, string>
) =>
  new Request(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString()
  });

export const extractCookie = (response: Response, name: string) => {
  const raw = response.headers.get("set-cookie");
  if (!raw) return null;
  const parts = raw.split(/, (?=[^;]+?=)/g);
  for (const part of parts) {
    const [cookiePair] = part.split(";");
    const [cookieName, cookieValue] = cookiePair.split("=");
    if (cookieName === name) return `${cookieName}=${cookieValue}`;
  }
  return null;
};

export const addCookie = (request: Request, cookie: string | null) => {
  if (!cookie) return request;
  const headers = new Headers(request.headers);
  headers.set("cookie", cookie);
  return new Request(request, { headers });
};
