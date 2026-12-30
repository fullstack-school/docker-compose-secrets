# plans-api

A small API with a Postgres database.

    cp .env.example .env   # non-secret settings
    mkdir -m 700 secrets   # then create the files below
    docker compose up --build

Secrets are Docker Compose secrets, one value per file in `secrets/` (gitignored):

| File | Value |
| --- | --- |
| `postgres_password` | Database password |
| `database_url` | `postgres://app:<password>@db:5432/app`, with the same password (URL-encoded) |
| `session_secret` | Session token signing key |
| `stripe_webhook_secret` | Stripe webhook signing secret |

Keep the directory at mode 700 and the files at 644: Compose mounts them with
their host permissions, and the API runs as a non-root user that must read them.

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
