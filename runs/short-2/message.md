The app's secrets now come from Docker Compose secrets instead of `.env`, but I couldn't test the Compose setup because Docker isn't installed here. Run `docker compose up --build`, then check that `GET /plans` works.

The typecheck passes. Run directly with Node, the app starts from the secret files, and `/session` and the Stripe webhook both use the right keys. The database connection wasn't tested.

**What changed**
- **Secret files:** your four existing values are now in `secrets/`, one file each: `postgres_password`, `database_url`, `session_secret` and `stripe_webhook_secret`. The folder is ignored by both git and Docker builds.
- **`.env` and `.env.example`:** these now hold only `POSTGRES_USER`, `POSTGRES_DB`, `PORT` and `LOG_LEVEL`.
- **`compose.yaml`:** each container gets only the secrets it needs. The API no longer sees `POSTGRES_PASSWORD` separately, and the database no longer sees the Stripe or session secrets. Neither loads all of `.env` any more.
- **`src/config.ts`:** it reads secrets from `/run/secrets`, and stops at startup if one is missing or empty.
- **`npm run dev`:** it reads from `./secrets` instead.
- **README:** the setup steps are updated.

**Good to know**
- **Existing database:** the password is unchanged, so your current data volume should keep working. To change it later, run `ALTER ROLE` in Postgres and update both `postgres_password` and `database_url`; Postgres only reads the password file when it first creates the database.
- **Environment variables no longer work for secrets:** anything that sets `DATABASE_URL` or the others that way, such as CI or another host, needs to provide files instead. `SECRETS_DIR` sets where the app looks.
- **Still plain text on disk:** Compose mounts these files without encrypting them. The gain is that secrets stay out of container environments and `docker inspect`. The files are readable by all users so the non-root API can open them, but the folder is restricted to your user.

`.env` was never committed, so nothing needs rotating because of git history. I haven't committed any of this.
