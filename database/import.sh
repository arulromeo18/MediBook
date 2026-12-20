#!/usr/bin/env bash
# Optional directory fixtures for a fresh local database. Never import patient or login data.
set -eu
cd "$(dirname "$0")"
for collection in hospitals doctors; do
  mongoimport --host 127.0.0.1 --port 27017 --db "${MEDIBOOK_DATABASE:-hospitaldb}" \
    --collection "$collection" --file "$collection.json" --jsonArray --mode=insert --stopOnError
done
echo 'Directory data imported. Follow README.md to create verified accounts.'
