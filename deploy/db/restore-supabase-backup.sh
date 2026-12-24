#!/bin/sh
# Importa um backup do Supabase (SQL texto, .gz ou não) com o stack já no ar e o banco vazio.
# Traz só auth.users, auth.identities e public.fitness_app_state, em uma única transação:
# se algo falhar (ex.: usuário já existente), nada é gravado.
#
#   deploy/db/restore-supabase-backup.sh backup.gz docker exec -i <container-db> psql -U postgres -d postgres
set -eu
backup="$1"; shift
case "$backup" in *.gz) reader="gunzip -c" ;; *) reader="cat" ;; esac

work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
$reader "$backup" | awk '
  !copying && /^COPY / {
    name = $2; gsub(/"/, "", name)
    keep = (name == "auth.users" || name == "auth.identities" || name == "public.fitness_app_state")
    copying = 1
  }
  copying { if (keep) print; if ($0 == "\\.") copying = 0 }
' > "$work/data.sql"
for table in users identities fitness_app_state; do
  grep -qE "^COPY \"?(auth|public)\"?\.\"?$table\"? " "$work/data.sql" || { echo "tabela $table não encontrada no backup" >&2; exit 1; }
done

{
  echo '\set ON_ERROR_STOP on'
  echo 'begin;'
  # O dump traz identities antes de users; adia as chaves estrangeiras.
  echo 'set local session_replication_role = replica;'
  cat "$work/data.sql"
  echo 'commit;'
  echo 'select (select count(*) from auth.users) as usuarios, (select count(*) from auth.identities) as identidades, (select count(*) from public.fitness_app_state) as treinos;'
} | "$@"
