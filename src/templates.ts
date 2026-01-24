import { HabitWithStatus, User } from "./repo";

const layout = (title: string, body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Space+Grotesk:wght@400;600&display=swap"
      rel="stylesheet"
    />
    <script src="https://unpkg.com/htmx.org@1.9.12"></script>
    <style>
      :root {
        color-scheme: light;
        --ink: #1b1b1f;
        --muted: #5f5f6a;
        --paper: #f6f2eb;
        --card: #ffffff;
        --accent: #e06d4b;
        --accent-soft: #f5d1c2;
        --shadow: 0 20px 50px rgba(26, 25, 23, 0.15);
        --radius: 22px;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        font-family: "Space Grotesk", system-ui, sans-serif;
        color: var(--ink);
        background: radial-gradient(circle at top, #fff8f0 0%, #f2e9dc 45%, #efe1d3 100%);
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 48px 20px;
      }

      main {
        width: min(960px, 100%);
      }

      .shell {
        background: var(--card);
        border-radius: var(--radius);
        box-shadow: var(--shadow);
        padding: clamp(24px, 5vw, 48px);
        border: 1px solid rgba(27, 27, 31, 0.08);
      }

      h1,
      h2,
      h3 {
        font-family: "Fraunces", serif;
        margin: 0 0 16px;
        letter-spacing: 0.3px;
      }

      p {
        margin: 0 0 16px;
        color: var(--muted);
      }

      .grid {
        display: grid;
        gap: 24px;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      }

      .panel {
        padding: 20px;
        background: #fffaf6;
        border-radius: 18px;
        border: 1px solid rgba(27, 27, 31, 0.08);
      }

      form {
        display: grid;
        gap: 12px;
      }

      label {
        font-size: 0.9rem;
        font-weight: 600;
      }

      input,
      button {
        font-family: inherit;
        font-size: 1rem;
      }

      input {
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid rgba(27, 27, 31, 0.15);
      }

      button {
        padding: 12px 16px;
        border-radius: 999px;
        border: none;
        background: var(--accent);
        color: #fff;
        font-weight: 600;
        cursor: pointer;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
        box-shadow: 0 12px 24px rgba(224, 109, 75, 0.25);
      }

      .button-link {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 12px 16px;
        border-radius: 999px;
        background: var(--accent);
        color: #fff;
        font-weight: 600;
        text-decoration: none;
        box-shadow: 0 12px 24px rgba(224, 109, 75, 0.25);
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }

      .button-link:hover {
        transform: translateY(-2px);
      }

      button:hover {
        transform: translateY(-2px);
      }

      .ghost {
        background: transparent;
        color: var(--ink);
        border: 1px solid rgba(27, 27, 31, 0.2);
        box-shadow: none;
      }

      .habit-list {
        display: grid;
        gap: 12px;
        margin-top: 16px;
      }

      .habit-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-radius: 16px;
        background: #fffaf6;
        border: 1px solid rgba(27, 27, 31, 0.08);
      }

      .habit-title {
        font-weight: 600;
      }

      .habit-card.completed {
        background: var(--accent-soft);
      }

      .badge {
        font-size: 0.8rem;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(27, 27, 31, 0.08);
      }

      .header-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 20px;
      }

      .fade-in {
        animation: fadeUp 0.5s ease;
      }

      @keyframes fadeUp {
        from {
          opacity: 0;
          transform: translateY(8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      @media (max-width: 600px) {
        body {
          padding: 24px 16px;
        }
      }
    </style>
  </head>
  <body>
    <main>${body}</main>
  </body>
</html>`;

export const renderLoginPage = ({
  allowLocal,
  allowGoogle,
  message
}: {
  allowLocal: boolean;
  allowGoogle: boolean;
  message?: string;
}) =>
  layout(
    "Habit Tracker",
    `<section class="shell fade-in">
      <div class="header-row">
        <div>
          <h1>Habit Tracker</h1>
          <p>Lightweight check-ins for the habits you want to keep.</p>
        </div>
      </div>
      ${message ? `<p>${message}</p>` : ""}
      <div class="grid">
        ${
          allowGoogle
            ? `<div class="panel">
                <h3>Continue with Google</h3>
                <p>Jump straight in with your Google account.</p>
                <a class="button-link" href="/auth/google">Google Login</a>
              </div>`
            : ""
        }
        ${
          allowLocal
            ? `<div class="panel">
                <h3>Local account</h3>
                <form method="post" action="/auth/local/login">
                  <label for="email">Email</label>
                  <input id="email" name="email" type="email" required />
                  <label for="password">Password</label>
                  <input id="password" name="password" type="password" required />
                  <button type="submit">Login</button>
                </form>
                <div style="height: 16px"></div>
                <form method="post" action="/auth/local/signup">
                  <label for="signup_email">New email</label>
                  <input id="signup_email" name="email" type="email" required />
                  <label for="signup_password">New password</label>
                  <input id="signup_password" name="password" type="password" required />
                  <button type="submit" class="ghost">Create account</button>
                </form>
              </div>`
            : ""
        }
      </div>
    </section>`
  );

export const renderHabitsPage = (user: User, habits: HabitWithStatus[]) =>
  layout(
    "Your Habits",
    `<section class="shell fade-in">
      <div class="header-row">
        <div>
          <h1>Hello ${user.name}</h1>
          <p>Today is yours. Track the habits you care about.</p>
        </div>
        <form method="post" action="/logout">
          <button type="submit" class="ghost">Log out</button>
        </form>
      </div>
      <div class="panel">
        <h3>Daily habits</h3>
        <form hx-post="/habits" hx-target="#habits-list" hx-swap="outerHTML">
          <label for="habit_name">New habit</label>
          <input id="habit_name" name="name" type="text" required placeholder="Hydrate at lunch" />
          <button type="submit">Add habit</button>
        </form>
        ${renderHabitsList(habits)}
      </div>
    </section>`
  );

export const renderHabitsList = (habits: HabitWithStatus[]) => `
  <div id="habits-list" class="habit-list">
    ${
      habits.length
        ? habits
            .map(
              (habit) => `
            <form
              class="habit-card ${habit.completed ? "completed" : ""}"
              hx-post="/habits/${habit.id}/toggle"
              hx-target="#habits-list"
              hx-swap="outerHTML"
            >
              <div>
                <div class="habit-title">${habit.name}</div>
                <div class="badge">${habit.completed ? "Done" : "Open"}</div>
              </div>
              <button type="submit">${
                habit.completed ? "Undo" : "Mark done"
              }</button>
            </form>`
            )
            .join("\n")
        : `<p>No habits yet. Add one to get rolling.</p>`
    }
  </div>`;
