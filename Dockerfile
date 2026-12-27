# Two images from one file: `web` and `signaling`.
FROM node:24-alpine AS base
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/signaling/package.json apps/signaling/
COPY apps/web/package.json apps/web/
COPY packages/chat/package.json packages/chat/
COPY packages/protocol/package.json packages/protocol/
COPY packages/ui/package.json packages/ui/

FROM base AS build-web
RUN pnpm install --frozen-lockfile --filter web...
COPY . .
# Vite writes this address into the browser code, so it is needed at build time.
ARG VITE_SIGNALING_URL
RUN pnpm --filter web build

FROM base AS dependencies-web
RUN pnpm install --frozen-lockfile --prod --filter web

FROM base AS dependencies-signaling
RUN pnpm install --frozen-lockfile --prod --filter signaling

# The final images start clean, without pnpm and its download cache.
FROM node:24-alpine AS web
ENV NODE_ENV=production
WORKDIR /repo/apps/web
COPY --from=dependencies-web /repo /repo
COPY --from=build-web /repo/apps/web/dist dist
USER node
EXPOSE 3000
CMD ["node_modules/.bin/srvx", "--prod", "--port", "3000", "--static", "../client", "dist/server/server.js"]

FROM node:24-alpine AS signaling
ENV NODE_ENV=production
WORKDIR /repo/apps/signaling
COPY --from=dependencies-signaling /repo /repo
COPY apps/signaling/src src
# Node runs the TypeScript of this package too, so its code has to be there.
COPY packages/protocol/src /repo/packages/protocol/src
USER node
EXPOSE 8787
CMD ["node", "src/server.ts"]
