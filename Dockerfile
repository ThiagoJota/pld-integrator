# Serviço único (Render): builda o frontend, gera o client Prisma (Postgres) e
# serve o estático pelo próprio backend. Sem CORS, sem amarrar URLs entre serviços.

# 1) Build do frontend
FROM node:20-alpine AS frontend
WORKDIR /fe
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2) Backend + estático
FROM node:20-alpine AS backend
RUN apk add --no-cache openssl
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npx prisma generate --schema=prisma/schema.postgres.prisma
# Coloca o build do frontend onde o backend serve (./public)
COPY --from=frontend /fe/dist ./public

ENV NODE_ENV=production
EXPOSE 3001

COPY backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENTRYPOINT ["docker-entrypoint.sh"]
