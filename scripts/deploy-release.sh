#!/usr/bin/env bash
# Invoked by deploy-production.sh only after its locked, verified fast-forward.
set -euo pipefail

readonly compose_file="compose.production.yml"
readonly environment_file=".env.production"
export HOME_HUB_REVISION="$(git rev-parse HEAD)"
readonly event_writer="./scripts/record-ops-event.sh"
phase=build
bash "$event_writer" deployment_started 0 "$HOME_HUB_REVISION" 2>/dev/null || true
finish_release() {
  local status=$?
  trap - EXIT
  local event=deployment_failed
  [[ "$status" == 0 ]] && event=deployment_succeeded
  bash "$event_writer" "$event" "$status" "$HOME_HUB_REVISION" "$phase" 2>/dev/null || true
  exit "$status"
}
trap finish_release EXIT

docker compose \
  --env-file "$environment_file" \
  -f "$compose_file" \
  --profile tools \
  build api web migrate

phase=cutover
# The latest logging cutover replaces the active schema. Stop old writers before
# copying any records; keep this cutoff aligned with 0053 in the migration journal.
migration_table="$(docker compose --env-file "$environment_file" -f "$compose_file" \
  exec -T postgres psql -X -U home_hub -d home_hub -At -v ON_ERROR_STOP=1 \
  -c "SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL;")"
needs_logging_cutover=t
if [[ "$migration_table" == "t" ]]; then
  needs_logging_cutover="$(docker compose --env-file "$environment_file" -f "$compose_file" \
    exec -T postgres psql -X -U home_hub -d home_hub -At -v ON_ERROR_STOP=1 \
    -c 'SELECT NOT EXISTS (SELECT FROM drizzle.__drizzle_migrations WHERE created_at >= 1794127975016);')"
fi
needs_contacts_cutover=t
if [[ "$migration_table" == "t" ]]; then
  needs_contacts_cutover="$(docker compose --env-file "$environment_file" -f "$compose_file" \
    exec -T postgres psql -X -U home_hub -d home_hub -At -v ON_ERROR_STOP=1 \
    -c 'SELECT NOT EXISTS (SELECT FROM drizzle.__drizzle_migrations WHERE created_at >= 1795533820795);')"
fi
# Stop old writers and subscriptions before dropping the retired Contacts tables.
contacts_present="$(docker compose --env-file "$environment_file" -f "$compose_file" \
  exec -T postgres psql -X -U home_hub -d home_hub -At -v ON_ERROR_STOP=1 \
  -c "SELECT to_regclass('public.contacts') IS NOT NULL;")"
migration_options=(--rm)
if [[ "$needs_logging_cutover" != "f" || "$needs_contacts_cutover" != "f" || "$contacts_present" != "f" ]]; then
  docker compose --env-file "$environment_file" -f "$compose_file" stop api zero-cache
fi
# Retain the safeguards if replaying the historical Logs/training cutovers.
if [[ "$needs_logging_cutover" != "f" || "$needs_contacts_cutover" != "f" ]]; then
  ./scripts/backup-production-postgres.sh
  if [[ "$needs_logging_cutover" != "f" ]]; then
    migration_options+=(-e HOME_HUB_LOGGING_CUTOVER_READY=1)
  fi
  if [[ "$needs_contacts_cutover" != "f" ]]; then
    migration_options+=(-e HOME_HUB_CONTACTS_CUTOVER_READY=1)
  fi
fi

phase=migrate
docker compose \
  --env-file "$environment_file" \
  -f "$compose_file" \
  --profile tools \
  run "${migration_options[@]}" migrate

phase=backend
docker compose \
  --env-file "$environment_file" \
  -f "$compose_file" \
  up -d --no-build --wait api zero-cache

phase=web
docker compose \
  --env-file "$environment_file" \
  -f "$compose_file" \
  up -d --no-build --wait web

phase=health
curl --fail --silent --show-error \
  https://home.achichorro.com/api/ready >/dev/null
curl --fail --silent --show-error \
  https://home.achichorro.com/zero/keepalive >/dev/null
curl --fail --silent --show-error \
  https://home.achichorro.com/ >/dev/null

printf 'Deployment completed successfully: %s\n' "$HOME_HUB_REVISION"
