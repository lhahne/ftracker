import { describe, expect, it } from "vitest";
import { MockRepo } from "../src/repo";
import { todayIso } from "../src/utils";

describe("MockRepo", () => {
  it("seeds steve and a habit", async () => {
    const repo = new MockRepo();
    const steve = await repo.getUserByEmail("steve@local");
    expect(steve).not.toBeNull();
    if (!steve) return;
    const habits = await repo.listHabits(steve.id, todayIso());
    expect(habits.length).toBeGreaterThan(0);
  });

  it("creates and toggles habits", async () => {
    const repo = new MockRepo();
    const user = await repo.createUser({
      email: "alex@local",
      name: "Alex",
      provider: "local",
      externalId: null,
      passwordHash: null,
      passwordSalt: null
    });
    await repo.createHabit(user.id, "Read 10 pages");
    const date = todayIso();
    let habits = await repo.listHabits(user.id, date);
    expect(habits[0].completed).toBe(false);
    await repo.toggleHabit(user.id, habits[0].id, date);
    habits = await repo.listHabits(user.id, date);
    expect(habits[0].completed).toBe(true);
  });
});
