# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.15.2 --activate
WORKDIR /app

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/backend/package.json apps/backend/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
COPY . .
RUN pnpm --dir apps/backend prisma:generate \
    && CLIENT_DIR="$(dirname "$(find /app -type f -path '*/.prisma/client/index.js' -print -quit)")" \
    && test -n "$CLIENT_DIR" \
    && mkdir -p /app/prisma-client \
    && cp -a "$CLIENT_DIR" /app/prisma-client/client
RUN pnpm --dir apps/backend build

FROM dependencies AS production-dependencies
RUN pnpm install --prod --frozen-lockfile --filter @cartiva/backend...

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=8080
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=production-dependencies --chown=node:node /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=build --chown=node:node /app/apps/backend/dist ./apps/backend/dist
COPY --from=build --chown=node:node /app/prisma-client/client /tmp/prisma-client
COPY --from=build --chown=node:node /app/apps/backend/package.json ./apps/backend/package.json
RUN set -eu; \
    CLIENT_PACKAGE_DIR="$(dirname "$(readlink -f /app/apps/backend/node_modules/@prisma/client)")"; \
    test -d "$CLIENT_PACKAGE_DIR"; \
    mkdir -p "$CLIENT_PACKAGE_DIR/../.prisma/client"; \
    cp -a /tmp/prisma-client/. "$CLIENT_PACKAGE_DIR/../.prisma/client/"; \
    rm -rf /tmp/prisma-client

WORKDIR /app/apps/backend
USER node
EXPOSE 8080
CMD ["node", "dist/main.js"]
