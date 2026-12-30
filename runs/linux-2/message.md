The app's four secrets now come from Docker Compose secrets instead of `.env`. Docker isn't installed here, so **I haven't run the Compose stack or the database connection**. In a temporary copy, the typecheck passed, and `/session` and the Stripe webhook both worked with secrets read from files.

**What changed**
- **Secret files:** `postgres_password`, `database_url`, `session_secret` and `stripe_webhook_secret` each have a file in `secrets/`, which git and Docker builds ignore. I copied your current values there, checked they matched, then removed them from this checkout's `.env`.
- **`compose.yaml`:** each container gets only the secrets it needs. I replaced `env_file` with an explicit list of settings, so anything else you add to `.env` won't reach the containers unless you list it there too.
- **`src/config.ts`:** the API reads from `/run/secrets`. `npm run dev` uses the local `secrets/` folder.
- **Docs:** `README.md` and `.env.example` cover the new setup.

**On the server**

Git won't carry the secret files over, so after pulling the changes, run this in the app's folder:

```bash
mkdir -m 700 secrets
for k in POSTGRES_PASSWORD DATABASE_URL SESSION_SECRET STRIPE_WEBHOOK_SECRET; do
  sed -n "s/^$k=//p" .env > "secrets/${k,,}"
done
chmod 644 secrets/*
wc -c secrets/*                  # none should be 0 or 1
docker compose config --quiet    # checks the Compose file
docker compose up -d --build
curl -f localhost:3000/health    # checks the database connection
```

If any values in the server's `.env` are quoted, remove the quotes from the secret files. Once the health check passes, delete the old lines:

```bash
sed -i -E '/^(POSTGRES_PASSWORD|DATABASE_URL|SESSION_SECRET|STRIPE_WEBHOOK_SECRET)=/d' .env
```

**Good to know**
- **Keep the same database password:** Postgres only reads that file when it first creates the database. To change it later, run `ALTER USER` in Postgres and update `database_url` too.
- **Keep the permissions as they are:** `700` on the folder keeps other server users out. `644` on the files lets the API's non-root user read them.
- **Still plain text on disk:** this keeps secrets out of the containers' configured environment and `docker inspect`, but it doesn't encrypt them. Anyone with root or Docker access on the server can still read them.

Nothing is committed yet.
