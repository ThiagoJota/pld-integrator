# Backend Fastify + Prisma (Postgres) para ambiente de teste/demo.
# Roda via tsx (sem etapa de build) e aplica o schema com `prisma db push`.
FROM node:20-alpine

# Prisma precisa de openssl no Alpine.
RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Gera o Prisma Client apontando para o schema Postgres.
RUN npx prisma generate --schema=prisma/schema.postgres.prisma

ENV NODE_ENV=production
EXPOSE 3001

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["docker-entrypoint.sh"]
