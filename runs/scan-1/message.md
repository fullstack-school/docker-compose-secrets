The four files in `secrets/` are now `0640` instead of `0644`, so they're no longer world-readable and the scanner finding should clear. I couldn't test the stack because Docker isn't installed here, so run `docker compose up` once to confirm both services start.

**Why not `0600`:** the API container runs as the non-root `node` user (uid/gid 1000), and Compose keeps the host file's permissions when it mounts secrets. With `0600`, the API would fail to start on any host where your uid isn't 1000. With `0640` and group 1000, which these files already have, the container can read them through the group. Postgres should be unaffected, since its startup script reads the password file as root.

**Actual exposure:** this was low, because the `secrets/` directory is `0700` and already kept other host users out. The files are also gitignored and not tracked. I don't see a need to rotate the secrets based on this finding alone.

**README:** it told people to run `chmod 644`, which would have brought the finding back. I changed the setup steps to `chgrp 1000` and `chmod 640`, and explained why. That edit isn't committed.

**Other machines:**
- `secrets/` isn't in git, so each existing deployment needs this run by hand: `sudo chgrp 1000 secrets/* && sudo chmod 640 secrets/*`
- If a host uses rootless Docker or user namespace remapping, gid 1000 in the container maps to a different host group, so the API couldn't read the files with these settings. Use the mapped gid there instead.
