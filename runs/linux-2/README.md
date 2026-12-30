# plans-api

A small API with a Postgres database.

Non-secret settings live in `.env`. Secrets live in `secrets/`, one value per
file, and are mounted into the containers at `/run/secrets`:

| File | Used by |
| --- | --- |
| `postgres_password` | db (only read when the database is first created) |
| `database_url` | api; contains the same password |
| `session_secret` | api |
| `stripe_webhook_secret` | api |

First-time setup:

    cp .env.example .env
    mkdir -m 700 secrets
    pw=$(openssl rand -hex 32)
    echo "$pw" > secrets/postgres_password
    echo "postgres://app:$pw@db:5432/app" > secrets/database_url
    openssl rand -hex 32 > secrets/session_secret
    nano secrets/stripe_webhook_secret   # paste the value from Stripe
    chmod 644 secrets/*
    docker compose up --build

Keep the directory at 700 and the files at 644. The directory keeps other users
on the host out; the files must be readable by the container's non-root user,
because Compose mounts them with their host permissions.

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
