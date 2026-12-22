# syntax=docker/dockerfile:1
#
# Web image. Vite builds static assets, nginx serves them - no Node at runtime.
# Build context is the monorepo root:
#   docker build -f apps/web/Dockerfile .

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

# The API base URL is baked in at BUILD time - Vite inlines VITE_* variables
# into the bundle, so this cannot be changed by setting an env var at runtime.
# A different environment needs a different build (or a runtime-config fetch).
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN npm run build --workspace @fitness/shared \
 && npm run build --workspace @fitness/web

FROM nginx:1.27-alpine AS runtime

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
