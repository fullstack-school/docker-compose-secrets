# docker-compose-secrets

[![ci](https://github.com/fullstack-school/docker-compose-secrets/actions/workflows/ci.yml/badge.svg)](https://github.com/fullstack-school/docker-compose-secrets/actions/workflows/ci.yml) [![Node 24.7+](https://img.shields.io/badge/node-24.7%2B-2f6f4f)](https://nodejs.org) [![Article](https://img.shields.io/badge/article-fullstack.school-2f6f4f)](https://fullstack.school/docker-compose-secrets/) [![Open in Codespaces](https://img.shields.io/badge/open_in-Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/fullstack-school/docker-compose-secrets)

A Node API that runs as a non-root user and reads its Docker Compose secrets from files, with a leak check for CI.

<!-- run compare -->
```console
$ npm run --silent report
| Where | .env file | file secret | environment secret | exported by a wrapper |
|---|---|---|---|---|
| docker inspect | shows | - | - | - |
| docker compose config | shows | - | - | - |
| /proc/1/environ | shows | - | - | shows |
| Node crash report | shows | - | - | shows |
| docker commit | shows | - | shows | - |
```

## What it shows

Measured on 30 December 2026 on GitHub's `ubuntu-24.04` runners with Docker Compose 5.8.1. The article is [How to use Docker Compose secrets when Node doesn't run as root](https://fullstack.school/docker-compose-secrets/).

- On Linux a file secret keeps the host file's owner and mode, so a 0600 file is unreadable to a container user with another uid. Compose ignores `uid` and `mode` on it.
- With 0644 files in a 0700 folder the stack runs, and a second user on the host is refused at the folder.
- A file secret showed up in none of the five places above. An environment secret is copied into the container, so `docker commit` keeps it.

## Run it

`npm test` checks the secret reader, the search and the recorded run, and needs no Docker:

<!-- run -->
```console
$ npm install
…
$ npm test
…
ℹ fail 0
…
```

With Docker running, start the stack and check it for leaks:

```bash
bash scripts/make-secrets.sh
docker compose up -d --build
node scripts/leak-check.ts
```

## Use it in your project

Copy `src/leaks.ts` and `scripts/leak-check.ts`, then run the check in CI while your stack is up. Make the secret files like this:

<!-- include: scripts/make-secrets.sh#make -->
```bash
mkdir -p secrets
chmod 700 secrets # other users on the host stop here
for name in db_password session_secret webhook_secret; do
  [ -e "secrets/$name" ] || openssl rand -hex 24 > "secrets/$name"
  chmod 644 "secrets/$name" # the container's user can read it
done
```

## How it works

| File | What it does |
|---|---|
| `compose.yaml` | The API and Postgres, each with only its own secrets |
| `src/config.ts` | Reads a secret, and says who owns the file when it can't |
| `src/leaks.ts`, `scripts/leak-check.ts` | Looks for each secret's value in a running stack and prints its name, never the value |
| `cases/` | One small Compose file per trap |
| `runs/` | What nine Claude Code runs wrote |
| `.github/workflows/leak-check.yml` | The leak check as a CI job, to copy |
| `.github/workflows/docker.yml` | The tests, on Linux |

## What the tests prove

- `permissions.test.ts`: which owner and mode a container user can read, on Linux.
- `settings.test.ts`: `uid` and `mode` do nothing on a file and work on an environment secret. `read_only` refuses the second kind.
- `change.test.ts`: when a running container sees a changed secret.
- `leaks.test.ts`: the table above.
- `stack.test.ts`: Postgres reads a 0600 file and the API doesn't; the 0700 folder stops a second host user.
- `leak-check.test.ts`: the check passes on the stack and catches three planted leaks.
- `agents.test.ts`: every stack Claude Code wrote starts on Linux and passes the check.

## Limits

Linux runners with rootful Docker only: rootless Docker and user namespaces map uids differently. The leak check knows only the values listed under `secrets:`, and it doesn't look inside your logs platform or backups. Anyone who can run `docker exec` can still read a mounted secret.

MIT licence. Questions and corrections: [open an issue](https://github.com/fullstack-school/docker-compose-secrets/issues).
