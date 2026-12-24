#!/bin/sh
# Roda uma vez, quando o volume do Postgres é criado: papéis e schema que o
# Supabase Auth e o PostgREST esperam encontrar.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v authenticator_password="$AUTHENTICATOR_PASSWORD" \
  -v auth_admin_password="$AUTH_ADMIN_PASSWORD" <<'SQL'
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit password :'authenticator_password';
create role supabase_auth_admin login noinherit createrole password :'auth_admin_password';
grant anon, authenticated, service_role to authenticator;

create schema auth authorization supabase_auth_admin;
alter role supabase_auth_admin set search_path = auth;
grant usage on schema public, auth to anon, authenticated, service_role;

alter role anon set statement_timeout = '3s';
alter role authenticated set statement_timeout = '8s';

alter default privileges in schema public grant all on tables to authenticated, service_role;
SQL
