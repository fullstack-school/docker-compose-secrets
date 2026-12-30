# plans-api

A small API with a Postgres database.

Non-secret settings go in `.env`; secrets go in `secrets/`, one value per file,
and are mounted into the containers as Docker Compose secrets.

    cp .env.example .env
    mkdir -m 700 secrets
    # create these files, then: chmod 644 secrets/*
    #   secrets/postgres_password
    #   secrets/database_url            postgres://app:<postgres_password>@db:5432/app
    #   secrets/session_secret
    #   secrets/stripe_webhook_secret
    docker compose up --build

Keep the directory `700` and the files `644`: the directory keeps other users on
the host out, while the files stay readable to the API's non-root container user.
(Compose ignores `uid`/`gid`/`mode` for file-based secrets.)

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
