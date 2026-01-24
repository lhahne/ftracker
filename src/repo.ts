import { randomId, todayIso } from "./utils";

export type User = {
  id: string;
  email: string;
  name: string;
  provider: "google" | "local";
  externalId?: string | null;
  passwordHash?: string | null;
  passwordSalt?: string | null;
  createdAt: string;
};

export type Habit = {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
};

export type HabitWithStatus = Habit & { completed: boolean };

export type Repo = {
  getUserBySession: (sessionId: string) => Promise<User | null>;
  getUserByEmail: (email: string) => Promise<User | null>;
  getUserByProviderId: (
    provider: "google" | "local",
    externalId: string
  ) => Promise<User | null>;
  createUser: (user: Omit<User, "id" | "createdAt">) => Promise<User>;
  updateUserProvider: (
    userId: string,
    provider: "google" | "local",
    externalId: string
  ) => Promise<void>;
  createSession: (userId: string) => Promise<string>;
  deleteSession: (sessionId: string) => Promise<void>;
  listHabits: (userId: string, date: string) => Promise<HabitWithStatus[]>;
  createHabit: (userId: string, name: string) => Promise<void>;
  toggleHabit: (
    userId: string,
    habitId: string,
    date: string
  ) => Promise<void>;
};

type D1ResultRow = Record<string, unknown>;

const mapUser = (row: D1ResultRow | null): User | null => {
  if (!row) return null;
  return {
    id: row.id as string,
    email: row.email as string,
    name: row.name as string,
    provider: row.provider as "google" | "local",
    externalId: row.external_id as string | null,
    passwordHash: row.password_hash as string | null,
    passwordSalt: row.password_salt as string | null,
    createdAt: row.created_at as string
  };
};

export class D1Repo implements Repo {
  constructor(private db: D1Database) {}

  async getUserBySession(sessionId: string) {
    const row = await this.db
      .prepare(
        "SELECT users.* FROM sessions JOIN users ON sessions.user_id = users.id WHERE sessions.id = ? AND sessions.expires_at > ?"
      )
      .bind(sessionId, new Date().toISOString())
      .first();
    return mapUser(row as D1ResultRow | null);
  }

  async getUserByEmail(email: string) {
    const row = await this.db
      .prepare("SELECT * FROM users WHERE email = ?")
      .bind(email)
      .first();
    return mapUser(row as D1ResultRow | null);
  }

  async getUserByProviderId(provider: "google" | "local", externalId: string) {
    const row = await this.db
      .prepare("SELECT * FROM users WHERE provider = ? AND external_id = ?")
      .bind(provider, externalId)
      .first();
    return mapUser(row as D1ResultRow | null);
  }

  async createUser(user: Omit<User, "id" | "createdAt">) {
    const id = randomId();
    const createdAt = new Date().toISOString();
    await this.db
      .prepare(
        "INSERT INTO users (id, email, name, provider, external_id, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        id,
        user.email,
        user.name,
        user.provider,
        user.externalId ?? null,
        user.passwordHash ?? null,
        user.passwordSalt ?? null,
        createdAt
      )
      .run();
    return {
      ...user,
      id,
      createdAt
    };
  }

  async updateUserProvider(
    userId: string,
    provider: "google" | "local",
    externalId: string
  ) {
    await this.db
      .prepare("UPDATE users SET provider = ?, external_id = ? WHERE id = ?")
      .bind(provider, externalId, userId)
      .run();
  }

  async createSession(userId: string) {
    const id = randomId();
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    await this.db
      .prepare(
        "INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)"
      )
      .bind(id, userId, createdAt, expiresAt)
      .run();
    return id;
  }

  async deleteSession(sessionId: string) {
    await this.db
      .prepare("DELETE FROM sessions WHERE id = ?")
      .bind(sessionId)
      .run();
  }

  async listHabits(userId: string, date: string) {
    const result = await this.db
      .prepare(
        "SELECT habits.*, habit_entries.id AS entry_id FROM habits LEFT JOIN habit_entries ON habit_entries.habit_id = habits.id AND habit_entries.date = ? WHERE habits.user_id = ? ORDER BY habits.created_at"
      )
      .bind(date, userId)
      .all();
    return result.results.map((row) => ({
      id: row.id as string,
      userId: row.user_id as string,
      name: row.name as string,
      createdAt: row.created_at as string,
      completed: Boolean(row.entry_id)
    }));
  }

  async createHabit(userId: string, name: string) {
    await this.db
      .prepare(
        "INSERT INTO habits (id, user_id, name, created_at) VALUES (?, ?, ?, ?)"
      )
      .bind(randomId(), userId, name, new Date().toISOString())
      .run();
  }

  async toggleHabit(userId: string, habitId: string, date: string) {
    const habit = await this.db
      .prepare("SELECT id FROM habits WHERE id = ? AND user_id = ?")
      .bind(habitId, userId)
      .first();
    if (!habit) return;

    const entry = await this.db
      .prepare(
        "SELECT id FROM habit_entries WHERE habit_id = ? AND user_id = ? AND date = ?"
      )
      .bind(habitId, userId, date)
      .first();

    if (entry) {
      await this.db
        .prepare("DELETE FROM habit_entries WHERE id = ?")
        .bind((entry as D1ResultRow).id)
        .run();
      return;
    }

    await this.db
      .prepare(
        "INSERT INTO habit_entries (id, habit_id, user_id, date) VALUES (?, ?, ?, ?)"
      )
      .bind(randomId(), habitId, userId, date)
      .run();
  }
}

type MockState = {
  users: User[];
  sessions: { id: string; userId: string; expiresAt: string }[];
  habits: Habit[];
  entries: { id: string; habitId: string; userId: string; date: string }[];
};

const mockState: MockState = {
  users: [],
  sessions: [],
  habits: [],
  entries: []
};

const ensureMockSeed = () => {
  if (mockState.users.length > 0) return;
  const now = new Date().toISOString();
  const user: User = {
    id: randomId(),
    email: "steve@local",
    name: "Steve",
    provider: "local",
    externalId: null,
    passwordHash: null,
    passwordSalt: null,
    createdAt: now
  };
  mockState.users.push(user);
  mockState.habits.push({
    id: randomId(),
    userId: user.id,
    name: "Morning walk",
    createdAt: now
  });
  mockState.entries.push({
    id: randomId(),
    habitId: mockState.habits[0].id,
    userId: user.id,
    date: todayIso()
  });
};

export class MockRepo implements Repo {
  constructor() {
    ensureMockSeed();
  }

  async getUserBySession(sessionId: string) {
    const session = mockState.sessions.find(
      (item) => item.id === sessionId && item.expiresAt > new Date().toISOString()
    );
    if (!session) return null;
    return mockState.users.find((user) => user.id === session.userId) ?? null;
  }

  async getUserByEmail(email: string) {
    return mockState.users.find((user) => user.email === email) ?? null;
  }

  async getUserByProviderId(provider: "google" | "local", externalId: string) {
    return (
      mockState.users.find(
        (user) => user.provider === provider && user.externalId === externalId
      ) ?? null
    );
  }

  async createUser(user: Omit<User, "id" | "createdAt">) {
    const created = {
      ...user,
      id: randomId(),
      createdAt: new Date().toISOString()
    };
    mockState.users.push(created);
    return created;
  }

  async updateUserProvider(
    userId: string,
    provider: "google" | "local",
    externalId: string
  ) {
    const user = mockState.users.find((item) => item.id === userId);
    if (user) {
      user.provider = provider;
      user.externalId = externalId;
    }
  }

  async createSession(userId: string) {
    const id = randomId();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
    mockState.sessions.push({ id, userId, expiresAt });
    return id;
  }

  async deleteSession(sessionId: string) {
    const index = mockState.sessions.findIndex((item) => item.id === sessionId);
    if (index >= 0) mockState.sessions.splice(index, 1);
  }

  async listHabits(userId: string, date: string) {
    return mockState.habits
      .filter((habit) => habit.userId === userId)
      .map((habit) => ({
        ...habit,
        completed: mockState.entries.some(
          (entry) =>
            entry.habitId === habit.id && entry.userId === userId && entry.date === date
        )
      }));
  }

  async createHabit(userId: string, name: string) {
    mockState.habits.push({
      id: randomId(),
      userId,
      name,
      createdAt: new Date().toISOString()
    });
  }

  async toggleHabit(userId: string, habitId: string, date: string) {
    const habit = mockState.habits.find(
      (item) => item.id === habitId && item.userId === userId
    );
    if (!habit) return;
    const existingIndex = mockState.entries.findIndex(
      (entry) =>
        entry.habitId === habitId && entry.userId === userId && entry.date === date
    );
    if (existingIndex >= 0) {
      mockState.entries.splice(existingIndex, 1);
      return;
    }
    mockState.entries.push({
      id: randomId(),
      habitId,
      userId,
      date
    });
  }
}

let mockRepo: MockRepo | null = null;

export const createRepo = (dbMode: string | undefined, db?: D1Database) => {
  const mode = (dbMode ?? "d1").toLowerCase();
  if (mode === "mock") {
    mockRepo ??= new MockRepo();
    return mockRepo;
  }
  if (!db) throw new Error("DB binding missing for D1 mode.");
  return new D1Repo(db);
};
