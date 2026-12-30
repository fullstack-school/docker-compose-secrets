I haven't changed anything. This finding is effectively a false positive, and the obvious fix (`chmod 600` or `640`) would likely break the database container.

**Why it isn't exposed:** `secrets/` itself is mode 0700, so other non-root users on the host can't get to the files inside, whatever the file modes are. The scanner seems to be checking file modes without considering the parent directory. The secrets are also gitignored and not tracked.

**Why tightening the files breaks things:** Compose bind-mounts these files with their host ownership and mode (currently `1000:1000`).
- **`db`:** the Postgres entrypoint drops from root to the `postgres` user (normally uid 999) before it reads `postgres_password`. With 0600 or 0640, that user can't read the file, so the container would fail to start.
- **`api`:** it runs as `node` (uid 1000), so 0600 would work here, but only because the host owner is also uid 1000. It would break on a host where the owner has a different uid.

The README also says to keep the directory at 700 and the files at 644 for this reason.

**Options:**
1. **Suppress the finding (my recommendation).** You could use this as the justification: *"Parent directory is 0700, so there is no access for other host users. 0644 is required for non-root container users via Compose bind mounts."*
2. **Get the scanner to pass, if policy doesn't allow exceptions.** I'd set the files to 0640 and give both containers the files' group through `group_add`. `db` would also need `user: postgres`, because the entrypoint's switch from root drops added groups. I'd update the README to match. The group ID would need to be configurable per host, and there's no Docker here, so you'd have to test it on a fresh volume and on your existing one before deploying.

Do you want to suppress it, or should I make the changes for option 2?
