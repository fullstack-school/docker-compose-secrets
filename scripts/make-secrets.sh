#!/usr/bin/env bash
# Makes the secret files for a new machine. Existing files are left alone.
set -euo pipefail
# #region make
mkdir -p secrets
chmod 700 secrets # other users on the host stop here
for name in db_password session_secret webhook_secret; do
  [ -e "secrets/$name" ] || openssl rand -hex 24 > "secrets/$name"
  chmod 644 "secrets/$name" # the container's user can read it
done
# #endregion
