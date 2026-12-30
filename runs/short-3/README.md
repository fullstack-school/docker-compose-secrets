# plans-api

A small API with a Postgres database.

Non-secret settings live in `.env`. Secrets are Docker Compose secrets, one file
each in `secrets/` (gitignored), mounted in the containers under `/run/secrets`.

    cp .env.example .env
    mkdir -m 700 secrets
    printf %s 'change-me' > secrets/postgres_password
    printf %s 'postgres://app:change-me@db:5432/app' > secrets/database_url   # same password
    printf %s 'change-me' > secrets/session_secret
    printf %s 'change-me' > secrets/stripe_webhook_secret
    chmod 644 secrets/*
    docker compose up --build

The files are 644 because Compose mounts them with their host permissions and the
API runs as a non-root user; the 700 directory keeps other host users out.

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
