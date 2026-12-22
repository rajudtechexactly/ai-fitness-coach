# syntax=docker/dockerfile:1
#
# API image. Multi-stage so the runtime carries no compilers, dev dependencies,
# or TypeScript sources - only the built JS and production node_modules.
#
# Build context is the MONOREPO ROOT, not apps/api, because npm workspaces
# resolve @fitness/shared through the root node_modules:
#   docker build -f apps/api/Dockerfile .

# ---------- deps: install once, cached until a manifest changes ----------
FROM node:22-alpine AS deps
WORKDIR /app

# Copy only manifests first so `npm ci` is not invalidated by source edits.
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY prisma ./prisma

RUN npm ci

# ---------- build: compile shared + api, generate prisma client ----------
FROM deps AS build
WORKDIR /app

COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npx prisma generate \
 && npm run build --workspace @fitness/shared \
 && npm run build --workspace @fitness/api

# ---------- prod-deps: a clean runtime dependency tree ----------
# A separate install rather than `npm prune --omit=dev` on the build tree.
# Pruning does NOT remove the web workspace's packages, because React, Recharts
# and TanStack Query are production dependencies of @fitness/web - they were
# being shipped inside the API image for no reason. Scoping the install to the
# two workspaces the API actually needs removes them.
FROM node:22-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY prisma ./prisma

# --omit=optional matters as much as --omit=dev here: @prisma/client declares the
# `prisma` CLI as an OPTIONAL PEER dependency, which npm installs by default,
# dragging the CLI plus typescript, effect and fast-check into the runtime image.
# The API never shells out to the CLI - only migrations do, and those run from
# the `build` stage (see the migrate service in docker-compose.yml).
RUN npm ci --omit=dev --omit=optional \
      --workspace @fitness/api \
      --workspace @fitness/shared \
      --include-workspace-root \
 && npx --yes prisma@6.19.3 generate \
 && rm -rf /root/.npm /tmp/* \
 && npm cache clean --force

# ---------- runtime ----------
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
# Node does not reliably see the container's memory limit; keep the heap bounded.
ENV NODE_OPTIONS=--max-old-space-size=384

# dumb-init gives us a real PID 1 that forwards SIGTERM, so graceful shutdown
# actually runs. Without it Node is PID 1 and signal handling is unreliable.
RUN apk add --no-cache dumb-init

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
# Migrations ship with the image so the release step can apply them from here.
COPY --from=build /app/prisma ./prisma

# Run unprivileged. The node image ships a `node` user for exactly this.
USER node

EXPOSE 4000

# Liveness is checked here too, so a broken container is visible to plain
# `docker ps` and not only to an orchestrator.
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/v1/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "apps/api/dist/server.js"]
