import { describe, expect, it } from "vitest";
import {
  authAllowsGoogle,
  authAllowsLocal,
  hashPassword,
  todayIso,
  verifyPassword
} from "../src/utils";

describe("utils", () => {
  it("hashes and verifies password", async () => {
    const result = await hashPassword("super-secret");
    const ok = await verifyPassword("super-secret", result.salt, result.hash);
    const bad = await verifyPassword("wrong", result.salt, result.hash);
    expect(ok).toBe(true);
    expect(bad).toBe(false);
  });

  it("returns iso date", () => {
    const value = todayIso();
    expect(value).toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("detects provider flags", () => {
    expect(authAllowsGoogle("google")).toBe(true);
    expect(authAllowsLocal("google")).toBe(false);
    expect(authAllowsGoogle("both")).toBe(true);
    expect(authAllowsLocal("both")).toBe(true);
  });
});
