# FTracker

Cloudflare Workers habit tracker with Google OAuth, local auth, and D1 storage.

## Development

```bash
npm install
wrangler dev
```

Run tests:

```bash
npm test
```

Create `.dev.vars` in the project root:

```bash
ENV_MODE=development
AUTH_PROVIDER=both
DB_MODE=mock
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8787/auth/google/callback
```

### Notes
- In `ENV_MODE=development`, a user named `steve` is auto-created and signed in.
- `DB_MODE=mock` uses an in-memory database seeded with one habit.
- Switch to `DB_MODE=d1` to use D1 locally; run migrations with `wrangler d1 migrations apply`.

## Production

- Set `ENV_MODE=production`.
- Bind the D1 database in `wrangler.toml` and update `database_id`.
- Set Google OAuth secrets in your Workers environment.

### Production checklist
1. Configure `wrangler.toml` D1 `database_id` and run migrations.
2. Set `ENV_MODE=production`, `DB_MODE=d1`, `AUTH_PROVIDER=google|both`.
3. Add Google OAuth secrets in the Workers dashboard or `wrangler secret put`.
4. Confirm OAuth redirect URI for production (ex: `https://your-domain/auth/google/callback`).
5. Deploy with `wrangler deploy` and test login + habit tracking.
