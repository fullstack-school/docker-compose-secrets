The app now reads its four secrets from Docker Compose secrets, and `.env` only holds non-secret config. **I couldn't run the Compose stack because Docker isn't installed here**, so run `docker compose config -q` on the server before deploying.

In a temporary copy, the typecheck passed and the app started. Session tokens and webhook signatures matched the old secret values. I didn't test Postgres or `/plans`. Nothing is committed.

**What changed**
- **`compose.yaml`**: each service gets only the secrets it needs. The API gets `database_url`, `session_secret` and `stripe_webhook_secret`; Postgres gets `postgres_password` through `POSTGRES_PASSWORD_FILE`. I replaced `env_file` with named variables, so extra lines in `.env` no longer reach the containers.
- **`src/config.ts`**: secrets are read from `/run/secrets`, and the app won't start if one is missing or empty. `npm run dev` reads them from `./secrets`.
- **Your local files**: I moved the values from `.env` into `secrets/`, which git and Docker builds now ignore, and checked that they match the originals.
- **Docs**: I updated the README and `.env.example`.

**On the server**

`.env` and `secrets/` aren't in git, so the server needs the same split. After pulling the change, run this from the project directory:

```bash
(
set -e
mkdir -m 700 secrets
for k in POSTGRES_PASSWORD DATABASE_URL SESSION_SECRET STRIPE_WEBHOOK_SECRET; do
  f=secrets/$(echo "$k" | tr A-Z a-z)
  sed -n "s/^$k=//p" .env > "$f"
  chmod 644 "$f"
  [ -s "$f" ] || { echo "$k missing from .env"; exit 1; }
done
docker compose config -q
docker compose up -d --build
)
curl -f localhost:3000/plans
```

This copies values literally, so if any are quoted in the server's `.env`, remove the quotes from the new files. Once `/plans` works, delete those four lines from `.env`. The database volume and password don't change, but expect a short interruption while the containers are recreated.

**Good to know**
- **Permissions:** keep `secrets/` at `700` and the files at `644`. The directory blocks other users on the host, while the API's non-root user can still read the mounted files. Compose ignores `uid`, `gid` and `mode` for file-based secrets.
- **Still plaintext on disk:** this keeps secrets out of `docker inspect` and the API's environment, but doesn't encrypt them on the server.
- **Changing the database password:** update both `postgres_password` and `database_url`, and run `ALTER USER` in Postgres. The password file is only used when the database is first created.
