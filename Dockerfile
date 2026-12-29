FROM node:22-alpine AS source
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

FROM source AS mcp-build
RUN npm run build:mcp

FROM node:22-alpine AS mcp
WORKDIR /app
COPY --from=mcp-build /app/dist-mcp/server.js ./server.mjs
USER node
EXPOSE 8787
CMD ["node", "server.mjs"]

# Todos os modelos 3D. A camada só é refeita quando o catálogo muda de versão.
FROM node:22-alpine AS models3d
RUN apk add --no-cache git
WORKDIR /app
COPY scripts/fetch-models3d.mjs scripts/models3d-files.mjs ./scripts/
COPY src/data/models3d-catalog.json ./src/data/
RUN node scripts/fetch-models3d.mjs /models3d

FROM source AS build
# Sobrescrevem os valores de .env.production (que apontam para o Supabase antigo).
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run build

FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=models3d /models3d /usr/share/nginx/html
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
