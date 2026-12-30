The app's four secrets now come from Docker Compose secrets instead of `.env`. Docker isn't installed here, so I haven't run the Compose stack or validated `compose.yaml`; run `docker compose up --build` before you rely on it.

I did run the API directly against the new secret files. It typechecks and starts, and `/session` and `/webhooks/stripe` both use the right secrets. The database connection wasn't tested.

**What changed**
- **Secret files:** `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET` and `STRIPE_WEBHOOK_SECRET` each have their own file in `secrets/`. I copied your existing values, checked they matched, then removed them from `.env`. The folder is ignored by both git and Docker builds.
- **`compose.yaml`:** each service gets only the secrets it needs. Postgres reads its password through `POSTGRES_PASSWORD_FILE`.
- **`src/config.ts`:** the API reads secrets from `/run/secrets`, and fails at startup if one is missing or empty.
- **`npm run dev`:** it now reads from the local `secrets/` folder.
- **`.env`:** this still holds the non-secret settings: Postgres user and database name, port and log level. I updated `.env.example` and the README setup steps to match.

**Things to know**
- **Other deployments:** the API no longer accepts these secrets as environment variables. Anything running it outside Compose needs to mount the files, or set `SECRETS_DIR` to where they are.
- **Existing database:** the password hasn't changed, so your current data volume should keep working.
- **Changing the password:** it's in both `postgres_password` and `database_url`, so update both. For an existing database, also run `ALTER USER`, because Postgres only reads the file when it first initializes.
- **File permissions:** the secret files are readable by all users (644) because the API container runs as a non-root user. The `secrets/` folder itself is 700, which keeps other users on the host out.

Nothing is committed. Teammates will need to create their own `secrets/` folder when they pull this.
