const encoder = new TextEncoder();

export const SESSION_COOKIE = "session_id";

export const todayIso = () => new Date().toISOString().slice(0, 10);

export const randomId = () => crypto.randomUUID();

export const toBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes));

export const fromBase64 = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

export const hashPassword = async (password: string) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: 120_000,
      hash: "SHA-256"
    },
    key,
    256
  );

  return {
    salt: toBase64(salt),
    hash: toBase64(new Uint8Array(bits))
  };
};

export const verifyPassword = async (
  password: string,
  salt: string,
  expectedHash: string
) => {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: fromBase64(salt),
      iterations: 120_000,
      hash: "SHA-256"
    },
    key,
    256
  );
  const actual = toBase64(new Uint8Array(bits));
  return actual === expectedHash;
};

export const getProviderSetting = (value?: string) =>
  (value ?? "google").toLowerCase();

export const authAllowsLocal = (value?: string) => {
  const setting = getProviderSetting(value);
  return setting === "local" || setting === "both";
};

export const authAllowsGoogle = (value?: string) => {
  const setting = getProviderSetting(value);
  return setting === "google" || setting === "both";
};
