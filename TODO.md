# Next Steps

1. Update `wrangler.toml` with the real D1 `database_id` and deploy config.
2. Apply the D1 schema: `wrangler d1 migrations apply`.
3. Create `.dev.vars` with `ENV_MODE=development`, `AUTH_PROVIDER`, `DB_MODE`, and Google OAuth values.
4. Run locally: `npm install` then `wrangler dev`.
5. Verify Google OAuth redirect URI matches your dev/prod domains.
6. (Optional) Set env defaults in `wrangler.toml` for prod/dev.
