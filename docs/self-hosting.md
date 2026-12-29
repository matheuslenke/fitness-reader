# Self-hosting (Dokploy)

O `docker-compose.yml` roda o app sem o Supabase Cloud. O frontend não muda: ele continua usando o `supabase-js`, só que apontado para o próprio domínio.

| Serviço | Função |
| --- | --- |
| `db` | Postgres 17; `deploy/db/00-bootstrap.sh` cria os papéis na primeira subida |
| `auth` | Supabase Auth (GoTrue) com e-mail e senha, em `/auth/v1/*` |
| `migrate` | aplica `supabase/migrations` pendentes e termina |
| `rest` | PostgREST, em `/rest/v1/*` |
| `mcp` | servidor MCP (`mcp/`), em `/mcp`: a IA de cada pessoa monta e acompanha a série dela |
| `web` | nginx com o build do Vite, os modelos 3D (uns 300 MB, baixados do GitHub no build) e o proxy dos caminhos acima |

Variáveis: `.env.example`. O cadastro fica aberto; `DISABLE_SIGNUP=true` fecha.

Não há servidor de e-mail: a conta nova entra sem confirmar o endereço, e quem esquece a senha depende do script no fim desta página.

## Servidor MCP

Endereço para colar na IA: `https://<domínio>/mcp`. O login é o OAuth 2.1 do próprio Supabase Auth:

1. A IA lê `/.well-known/oauth-protected-resource/mcp`, registra-se no `auth` e manda a pessoa para `/autorizar`, que é uma tela do app.
2. O token recebido vale 1 hora e é renovado pela IA. O `mcp` confere cada pedido no `auth`, então desconectar no app corta o `/mcp` na hora; direto no `/rest/v1`, o token ainda lê a conta da própria pessoa até vencer.
3. O `mcp` acessa o banco com o token da pessoa. Quem separa as contas são as regras (RLS) do Postgres; o serviço não guarda nenhum segredo.

Para testar fora de uma IA: `npx @modelcontextprotocol/inspector`.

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
