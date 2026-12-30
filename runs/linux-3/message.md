The app's four secrets now come from Docker Compose secrets instead of `.env`. I couldn't test the Compose setup itself because Docker isn't installed here. The app typechecks, and with dummy secret files it signed a session token and verified a Stripe webhook correctly. The Postgres connection and `compose.yaml` are untested.

**What changed**
- **Secret files:** `secrets/` now holds `postgres_password`, `database_url`, `session_secret` and `stripe_webhook_secret`. I moved your existing values across unchanged and removed them from `.env`. The folder is ignored by both git and Docker builds.
- **`compose.yaml`:** each service gets only the secrets it needs. Postgres reads its password through `POSTGRES_PASSWORD_FILE`.
- **`src/config.ts`:** the app reads secrets from `/run/secrets`, and won't start if one is missing or empty. `npm run dev` reads them from `./secrets`.
- **Docs:** I updated `README.md` and `.env.example` to match.

**On the server**

If this checkout is the one on the server, just run the last two commands. Otherwise, pull the change and run all of this in the project folder:

```sh
mkdir -m 700 secrets
for k in POSTGRES_PASSWORD DATABASE_URL SESSION_SECRET STRIPE_WEBHOOK_SECRET; do
  sed -n "s/^$k=//p" .env > "secrets/${k,,}"
done
chmod 644 secrets/*
wc -c secrets/*   # none should be 0 or 1

# only once those look right:
sed -i -E '/^(POSTGRES_PASSWORD|DATABASE_URL|SESSION_SECRET|STRIPE_WEBHOOK_SECRET)=/d' .env

docker compose up -d --build
curl localhost:3000/health   # {"ok":true} means the DB login works
```

This assumes the values in the server's `.env` aren't wrapped in quotes; if they are, remove the quotes from the secret files.

**Worth knowing**
- **Clean out `.env`:** Postgres refuses to start on a new database if `POSTGRES_PASSWORD` is still there alongside the secret file.
- **Keep the same database password:** Postgres only reads that file when it first creates the database. To change the password later, run `ALTER USER` in Postgres and update both `postgres_password` and `database_url`.
- **File permissions:** the files are 644 so the app's non-root user can read them, and the 700 folder keeps out other non-root users on the server.
- **Not encrypted:** the secrets are still plain text on the server's disk. The gain is that they no longer appear in the containers' configured environment or `docker inspect`.

Nothing is committed yet.
