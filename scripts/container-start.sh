#!/bin/sh
set -eu
: "${FRONTEND_URL:?Set FRONTEND_URL to the HTTPS site origin}"
# The host mounts a fresh volume as root. Only the database directory is writable.
mkdir -p /var/data
chown guardian:guardian /var/data
exec gosu guardian node backend/src/server.js
