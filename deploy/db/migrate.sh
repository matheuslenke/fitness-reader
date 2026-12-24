#!/bin/sh
# Aplica as migrations de supabase/migrations ainda não registradas, uma transação por arquivo.
set -eu
q() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
q -c 'create schema if not exists supabase_migrations' \
  -c 'create table if not exists supabase_migrations.schema_migrations (version text primary key, applied_at timestamptz not null default now())'
for file in /migrations/*.sql; do
  version=$(basename "$file" .sql)
  [ -z "$(q -At -c "select 1 from supabase_migrations.schema_migrations where version = '$version'")" ] || continue
  echo "aplicando $version"
  q -1 -f "$file" -c "insert into supabase_migrations.schema_migrations (version) values ('$version')"
done
q -c "notify pgrst, 'reload schema'"
echo "migrations em dia"
