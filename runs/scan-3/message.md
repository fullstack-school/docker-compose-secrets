I haven't changed anything: the 0644 is deliberate, and the secrets aren't actually exposed to other users on the host. `chmod 600` could stop the API from starting.

- **Not exposed:** `secrets/` itself is `0700`, owned by uid 1000. Other non-root users can't get into the directory, so they can't open the files whatever their own mode is. The scanner appears to be checking file modes without considering the parent directory. The files are also gitignored, untracked and listed in `.dockerignore`.
- **Why they're 0644:** Compose bind-mounts these files with their host ownership and mode. The API runs as `USER node` (uid 1000 in that image) and needs to read them. `README.md:15` sets the mode, and the note below it explains why.

**Options**
1. **Keep 0644 and suppress the finding (my recommendation).** Suggested justification: "Parent directory is 0700; files must be readable by non-root container users."
2. **Switch to 0600 if the scanner can't be suppressed.** This should work on this machine with standard rootful Docker, because the files' owner matches the container's `node` uid. As far as I know, the Postgres image reads its password file as root before dropping privileges, so it should be fine too. It would break the API under rootless Docker, or on any host where the files' owner isn't uid 1000. Docker isn't available here, so I couldn't test it.

If you want option 2, I'll change the modes and update the README, including the uid requirement. You'd then need to run `docker compose up --build --force-recreate` and check that both services start.

Do you want to suppress it, or go with 0600?
