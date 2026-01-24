import { describe, expect, it } from "vitest";
import { D1Repo } from "../src/repo";
import { todayIso } from "../src/utils";

type FakeRow = Record<string, unknown>;

class FakeD1Database {
  users: FakeRow[] = [];
  sessions: FakeRow[] = [];
  habits: FakeRow[] = [];
  entries: FakeRow[] = [];

  prepare(sql: string) {
    return new FakeStatement(sql, this);
  }
}

class FakeStatement {
  constructor(private sql: string, private db: FakeD1Database, private params: unknown[] = []) {}

  bind(...params: unknown[]) {
    return new FakeStatement(this.sql, this.db, params);
  }

  async first() {
    const sql = this.sql;
    const params = this.params;

    if (sql.includes("FROM users WHERE email")) {
      const email = params[0];
      return this.db.users.find((user) => user.email === email) ?? null;
    }

    if (sql.includes("FROM users WHERE provider")) {
      const [provider, externalId] = params;
      return (
        this.db.users.find(
          (user) => user.provider === provider && user.external_id === externalId
        ) ?? null
      );
    }

    if (sql.includes("FROM sessions JOIN users")) {
      const [sessionId, now] = params as [string, string];
      const session = this.db.sessions.find(
        (item) => item.id === sessionId && String(item.expires_at) > now
      );
      if (!session) return null;
      return this.db.users.find((user) => user.id === session.user_id) ?? null;
    }

    if (sql.includes("FROM habits WHERE id")) {
      const [habitId, userId] = params;
      return (
        this.db.habits.find(
          (habit) => habit.id === habitId && habit.user_id === userId
        ) ?? null
      );
    }

    if (sql.includes("FROM habit_entries WHERE habit_id")) {
      const [habitId, userId, date] = params;
      return (
        this.db.entries.find(
          (entry) =>
            entry.habit_id === habitId &&
            entry.user_id === userId &&
            entry.date === date
        ) ?? null
      );
    }

    return null;
  }

  async all() {
    const sql = this.sql;
    const params = this.params;
    if (sql.includes("FROM habits LEFT JOIN habit_entries")) {
      const [date, userId] = params;
      const rows = this.db.habits
        .filter((habit) => habit.user_id === userId)
        .map((habit) => {
          const entry = this.db.entries.find(
            (item) =>
              item.habit_id === habit.id &&
              item.user_id === userId &&
              item.date === date
          );
          return {
            ...habit,
            entry_id: entry?.id ?? null
          };
        });
      return { results: rows };
    }
    return { results: [] };
  }

  async run() {
    const sql = this.sql;
    const params = this.params;

    if (sql.startsWith("INSERT INTO users")) {
      const [id, email, name, provider, externalId, passwordHash, passwordSalt, createdAt] =
        params;
      this.db.users.push({
        id,
        email,
        name,
        provider,
        external_id: externalId,
        password_hash: passwordHash,
        password_salt: passwordSalt,
        created_at: createdAt
      });
      return { success: true };
    }

    if (sql.startsWith("UPDATE users")) {
      const [provider, externalId, userId] = params;
      const user = this.db.users.find((item) => item.id === userId);
      if (user) {
        user.provider = provider;
        user.external_id = externalId;
      }
      return { success: true };
    }

    if (sql.startsWith("INSERT INTO sessions")) {
      const [id, userId, createdAt, expiresAt] = params;
      this.db.sessions.push({ id, user_id: userId, created_at: createdAt, expires_at: expiresAt });
      return { success: true };
    }

    if (sql.startsWith("DELETE FROM sessions")) {
      const [sessionId] = params;
      this.db.sessions = this.db.sessions.filter((item) => item.id !== sessionId);
      return { success: true };
    }

    if (sql.startsWith("INSERT INTO habits")) {
      const [id, userId, name, createdAt] = params;
      this.db.habits.push({ id, user_id: userId, name, created_at: createdAt });
      return { success: true };
    }

    if (sql.startsWith("DELETE FROM habit_entries")) {
      const [entryId] = params;
      this.db.entries = this.db.entries.filter((item) => item.id !== entryId);
      return { success: true };
    }

    if (sql.startsWith("INSERT INTO habit_entries")) {
      const [id, habitId, userId, date] = params;
      this.db.entries.push({ id, habit_id: habitId, user_id: userId, date });
      return { success: true };
    }

    return { success: true };
  }
}

describe("D1Repo", () => {
  it("creates users and sessions", async () => {
    const db = new FakeD1Database();
    const repo = new D1Repo(db as unknown as D1Database);
    const user = await repo.createUser({
      email: "d1@local",
      name: "D1",
      provider: "local",
      externalId: null,
      passwordHash: "hash",
      passwordSalt: "salt"
    });
    const sessionId = await repo.createSession(user.id);
    const sessionUser = await repo.getUserBySession(sessionId);
    expect(sessionUser?.email).toBe("d1@local");
  });

  it("updates provider info", async () => {
    const db = new FakeD1Database();
    const repo = new D1Repo(db as unknown as D1Database);
    const user = await repo.createUser({
      email: "d1@local",
      name: "D1",
      provider: "local",
      externalId: null,
      passwordHash: null,
      passwordSalt: null
    });
    await repo.updateUserProvider(user.id, "google", "sub123");
    const updated = await repo.getUserByProviderId("google", "sub123");
    expect(updated?.id).toBe(user.id);
  });

  it("creates and toggles habits", async () => {
    const db = new FakeD1Database();
    const repo = new D1Repo(db as unknown as D1Database);
    const user = await repo.createUser({
      email: "habit@local",
      name: "Habit",
      provider: "local",
      externalId: null,
      passwordHash: null,
      passwordSalt: null
    });
    await repo.createHabit(user.id, "Meditate");
    const date = todayIso();
    let habits = await repo.listHabits(user.id, date);
    expect(habits.length).toBe(1);
    expect(habits[0].completed).toBe(false);
    await repo.toggleHabit(user.id, habits[0].id, date);
    habits = await repo.listHabits(user.id, date);
    expect(habits[0].completed).toBe(true);
  });
});
