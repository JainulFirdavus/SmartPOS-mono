# One image: the API server (every module in one process) and the web app.
FROM node:22-slim
WORKDIR /app
# pg_dump / pg_restore for backups: the PostgreSQL 16 client (matches the database server version).
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-common ca-certificates \
  && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
  && apt-get install -y --no-install-recommends postgresql-client-16 \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY packages ./packages
COPY apps ./apps
COPY scripts ./scripts
COPY docs ./docs
RUN npm ci --include=dev && npm run build:web
EXPOSE 3100 8080
# setup is safe on every start: it only creates what is missing (and loads the demo restaurant the first time).
CMD ["sh", "-c", "npx tsx scripts/setup.ts && npm start"]
