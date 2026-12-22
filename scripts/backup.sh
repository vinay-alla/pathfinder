#!/usr/bin/env bash
# Dumps the database and encrypts it before it touches the disk:  scripts/backup.sh <file.gpg>
# Needs MONGODB_URI and BACKUP_PASSPHRASE (20+ characters), mongodump and gpg.
# There is no unencrypted mode on purpose: this repository is public, and so are its artifacts.
set -euo pipefail
out="${1:?Usage: scripts/backup.sh <file.gpg>}"
: "${MONGODB_URI:?MONGODB_URI is not set}"
if [ "${#BACKUP_PASSPHRASE}" -lt 20 ]; then
  echo "BACKUP_PASSPHRASE must be at least 20 characters. Nothing was backed up." >&2
  exit 1
fi

# The address holds a password, so it goes in a private file and not on the command line
umask 077
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
printf 'uri: "%s"\n' "$MONGODB_URI" > "$work/config.yaml"

# --quiet: collection names and hosts stay out of the public log
mongodump --quiet --config "$work/config.yaml" --readPreference secondaryPreferred --gzip --archive |
  gpg --batch --yes --quiet --homedir "$work" --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 --output "$out" 3<<<"$BACKUP_PASSPHRASE"

size="$(wc -c < "$out")"
[ "$size" -gt 300 ] || { echo "The backup is only $size bytes, so something went wrong." >&2; exit 1; }
echo "Backup written: $size bytes, encrypted."
