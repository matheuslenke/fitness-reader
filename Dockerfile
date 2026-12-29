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

FROM source AS build
# Sobrescrevem os valores de .env.production (que apontam para o Supabase antigo).
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
RUN npm run build

FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
