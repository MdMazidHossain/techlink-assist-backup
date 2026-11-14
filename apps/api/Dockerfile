# ---------- Builder ----------
FROM node:24-slim AS builder

# OpenSSL দরকার — Prisma engine detect করার জন্য (native = debian-openssl-3.0.x)
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/ui/package.json ./packages/ui/

RUN pnpm install --frozen-lockfile

COPY apps/api ./apps/api
COPY packages ./packages

WORKDIR /repo/apps/api
RUN pnpm exec prisma generate
RUN pnpm build

# ---------- Runtime ----------
FROM node:24-slim AS runtime

# OpenSSL runtime-এও দরকার
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@11.25.0 --activate

ENV NODE_ENV=production
ENV COREPACK_HOME=/home/app/.cache/node/corepack

WORKDIR /repo

# Non-root user (home directory সহ)
RUN groupadd -r app && useradd -r -g app -m -d /home/app app

COPY --from=builder --chown=app:app /repo ./

# app user হিসেবে pnpm pre-warm (corepack cache তৈরি হবে, runtime-এ download লাগবে না)
USER app
RUN pnpm --version

WORKDIR /repo/apps/api
USER app

EXPOSE 3000

CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
