# Self-hosting (Dokploy)

O `docker-compose.yml` roda o app sem o Supabase Cloud. O frontend não muda: ele continua usando o `supabase-js`, só que apontado para o próprio domínio.

| Serviço | Função |
| --- | --- |
| `db` | Postgres 17; `deploy/db/00-bootstrap.sh` cria os papéis na primeira subida |
| `auth` | Supabase Auth (GoTrue) com e-mail e senha, em `/auth/v1/*` |
| `migrate` | aplica `supabase/migrations` pendentes e termina |
| `rest` | PostgREST, em `/rest/v1/*` |
| `web` | nginx com o build do Vite e o proxy dos caminhos acima |

Variáveis: `.env.example`. Contas novas ficam bloqueadas por padrão (`DISABLE_SIGNUP=true`).

## Importar o backup do Supabase

Com o stack no ar e **antes do primeiro login** (o banco precisa estar vazio):

```bash
deploy/db/restore-supabase-backup.sh backup.gz docker exec -i <container-db> psql -U postgres -d postgres
```

Importa usuários e treinos, mantendo os ids. Quem entrava com Google ainda não tem senha.

## Definir ou trocar a senha

O id está em `auth.users`.

```bash
printf '%s' "$SENHA" | deploy/db/set-password.sh <id-do-usuario> docker exec -i <container-db> psql -U postgres -d postgres
```
