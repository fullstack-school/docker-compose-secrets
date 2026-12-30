# plans-api

A small API with a Postgres database.

Non-secret settings go in `.env`; secrets go in `secrets/`, one value per file,
and are mounted into the containers as Docker Compose secrets.

    cp .env.example .env
    mkdir -m 700 secrets
    # create these files, then: sudo chgrp 1000 secrets/* && chmod 640 secrets/*
    #   secrets/postgres_password
    #   secrets/database_url            postgres://app:<postgres_password>@db:5432/app
    #   secrets/session_secret
    #   secrets/stripe_webhook_secret
    docker compose up --build

Keep the directory `700` and the files `640` with group `1000`: nothing is
world-readable, while the API's non-root container user (`node`, uid/gid 1000)
can still read its secrets through the group. Postgres reads its password file as
root before dropping privileges. This assumes rootful Docker without user
namespace remapping, which would change what gid 1000 means on the host.
(Compose ignores `uid`/`gid`/`mode` for file-based secrets.)

`GET /plans`, `POST /session`, `POST /webhooks/stripe`.
