#!/usr/bin/env bash
# Shared backup primitive. No database credentials, upload or scheduling here.
# The caller must verify its source and retain the recovery identity separately.
sb_encrypt_app_dump(){
 (
  set -euo pipefail
  umask 077
  local recipient="$1" archive="$2"
  shift 2
  [[ "$recipient" == age1* && "$archive" == *.dump.age && ! -e "$archive" ]]
  [[ "$#" -ge 1 ]]
  trap 'rm -f -- "$archive"' ERR
  "$@" --format=custom --compress=9 \
    --schema=public --schema=private --schema=smart_assistant_private \
    --schema=smart_budget_backups --schema=incident_backup_20261116 \
    --no-publications --no-subscriptions |
    age --encrypt --recipient "$recipient" --output "$archive"
  test -s "$archive"
  [[ "$(stat -c%s "$archive")" -ge 4096 ]]
  [[ "$(head -c 21 "$archive")" == "age-encryption.org/v1" ]]
  trap - ERR
 )
}
