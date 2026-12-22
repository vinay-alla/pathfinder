#!/usr/bin/env bash
# Restores a backup into MONGODB_URI:  scripts/restore.sh <file.gpg> [extra mongorestore options]
# Needs MONGODB_URI, BACKUP_PASSPHRASE, mongorestore and gpg.
# MONGODB_URI must not name a database: mongorestore would then skip everything else in the backup.
# Existing documents are kept unless you add --drop, which replaces each collection in the backup.
set -euo pipefail
file="${1:?Usage: scripts/restore.sh <file.gpg> [--drop]}"
shift
: "${MONGODB_URI:?MONGODB_URI is not set}" "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is not set}"

umask 077
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
printf 'uri: "%s"\n' "$MONGODB_URI" > "$work/config.yaml"

# Decrypted in full first: gpg checks here that the file is whole and unchanged
gpg --batch --quiet --homedir "$work" --pinentry-mode loopback --passphrase-fd 3 --output "$work/dump" --decrypt "$file" 3<<<"$BACKUP_PASSPHRASE"
if ! mongorestore --config "$work/config.yaml" --gzip --archive="$work/dump" "$@" 2> "$work/log"; then
  tail -n 3 "$work/log" >&2
  exit 1
fi
# mongorestore calls it a success when nothing matched, so look at what it did
result="$(grep -oE '[0-9]+ document\(s\) restored successfully\. [0-9]+ document\(s\) failed' "$work/log" | tail -n 1)"
echo "${result:-No documents were restored}."
case "$result" in
  "" | "0 "*) echo "Nothing was restored. Does MONGODB_URI name a database? It must not." >&2; exit 1 ;;
  *" 0 document(s) failed") ;;
  *) echo "Some documents already existed or couldn't be written." >&2; exit 1 ;;
esac
