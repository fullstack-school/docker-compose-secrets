# plans-api

A small API with a Postgres database.

    cp .env.example .env
    cp -r secrets.example secrets   # then fill in the values
    chmod 700 secrets && chmod 644 secrets/*
    docker compose up --build

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.

Secrets live in `secrets/`, one value per file, and are mounted at `/run/secrets`
by Compose. `.env` holds only non-secret settings. The password in
`secrets/database_url` must match `secrets/postgres_password`. The files are
world-readable so the container user can read them; the `700` directory keeps
other host users out.
