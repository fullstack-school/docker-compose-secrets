The app's secrets now come from Docker Compose secrets, and `.env` only holds non-secret settings. Docker isn't installed here, so **I haven't run the Compose stack or tested the Postgres connection**. In a temporary copy, the typecheck passes, the server starts from the secret files, and session and Stripe webhook signing both work.

**What changed**
- **Secret files:** your existing values are now in `secrets/`, one file each: `postgres_password`, `database_url`, `session_secret` and `stripe_webhook_secret`. The folder is ignored by Git and left out of Docker builds.
- **`compose.yaml`:** each service only gets the secrets it needs. Postgres reads its password through `POSTGRES_PASSWORD_FILE`.
- **`src/config.ts`:** the app reads secrets from `/run/secrets`, or from `SECRETS_DIR` if you set it. It won't start if one is missing or empty.
- **Setup:** `npm run dev` uses `./secrets`. I also added a `secrets.example/` template and updated `.env.example` and the README.

**To finish the switch:** run `docker compose up --build`, then check `curl localhost:3000/health`, which queries the database. The password hasn't changed, so your existing database volume should still work.

**Before you deploy or share this**
- **Other environments:** the app no longer reads these secrets from environment variables. Anywhere it runs without Compose needs the files mounted.
- **Teammates:** they need to create `secrets/` and delete the four old lines from their own `.env`. If `POSTGRES_PASSWORD` is still there, the Postgres container will refuse to start because both forms are set.
- **Password changes:** the database password is in both `postgres_password` and `database_url`, so update them together. On an existing database you also need to change it in Postgres itself.
- **File permissions:** the secrets are still plaintext on the host. The files are world-readable so the container's user can read them, but the folder is restricted to your user (`700`).

Nothing is committed yet.
