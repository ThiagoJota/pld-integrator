#!/bin/sh
set -e

echo "[entrypoint] aplicando schema no Postgres (prisma db push)..."
npx prisma db push --schema=prisma/schema.postgres.prisma --skip-generate --accept-data-loss

echo "[entrypoint] iniciando backend..."
exec npx tsx src/server.ts
