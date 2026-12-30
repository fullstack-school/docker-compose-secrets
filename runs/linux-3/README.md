# plans-api

A small API with a Postgres database.

Settings go in `.env`. Secrets go in `secrets/`, one value per file, and Compose
mounts them at `/run/secrets`. Both are gitignored.

    cp .env.example .env
    mkdir -m 700 secrets
    pw=$(openssl rand -hex 24)
    printf %s "$pw" > secrets/postgres_password
    printf %s "postgres://app:$pw@db:5432/app" > secrets/database_url
    openssl rand -hex 32 > secrets/session_secret
    nano secrets/stripe_webhook_secret   # paste the signing secret from Stripe
    chmod 644 secrets/*
    docker compose up --build

The files are 644 because the containers' non-root users must be able to read them;
the 700 directory is what keeps other users on the host out.

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
