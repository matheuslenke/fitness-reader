# Self-hosting (Dokploy)

O `docker-compose.yml` roda o app sem o Supabase Cloud. O frontend não muda: ele continua usando o `supabase-js`, só que apontado para o próprio domínio.

| Serviço | Função |
| --- | --- |
| `db` | Postgres 17; `deploy/db/00-bootstrap.sh` cria os papéis na primeira subida |
| `auth` | Supabase Auth (GoTrue) com login Google, em `/auth/v1/*` |
| `migrate` | aplica `supabase/migrations` pendentes e termina |
| `rest` | PostgREST, em `/rest/v1/*` |
| `web` | nginx com o build do Vite e o proxy dos caminhos acima |

Variáveis: `.env.example`. O cliente OAuth do Google precisa da URI de redirecionamento `$PUBLIC_URL/auth/v1/callback`.

## Importar o backup do Supabase

Com o stack no ar e **antes do primeiro login** (o banco precisa estar vazio):

```bash
deploy/db/restore-supabase-backup.sh backup.gz docker exec -i <container-db> psql -U postgres -d postgres
```

Importa usuários, identidades do Google e treinos, mantendo os ids. Cada pessoa entra com a mesma conta Google e encontra seus dados.
