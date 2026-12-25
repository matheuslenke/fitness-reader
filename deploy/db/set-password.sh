#!/bin/sh
# Define a senha de um usuário que já existe. A senha vem pela entrada padrão.
#
#   printf '%s' "$SENHA" | deploy/db/set-password.sh <id-do-usuario> docker exec -i <container-db> psql -U postgres -d postgres
set -eu
user_id=$1; shift
case "$user_id" in *[!0-9a-f-]*|'') echo "id inválido" >&2; exit 1 ;; esac
password=$(base64 | tr -d '\n')
[ -n "$password" ] || { echo "senha vazia" >&2; exit 1; }
"$@" -q -v ON_ERROR_STOP=1 <<SQL
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do \$\$
begin
  update auth.users
  set encrypted_password = extensions.crypt(convert_from(decode('$password', 'base64'), 'UTF8'), extensions.gen_salt('bf', 10)),
      email_confirmed_at = coalesce(email_confirmed_at, now())
  where id = '$user_id';
  if not found then raise exception 'usuário não encontrado'; end if;
end
\$\$;
SQL
echo "senha definida"
