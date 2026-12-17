FROM node:22-alpine AS base
RUN npm install -g pnpm@12.6.0
WORKDIR /repo

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --offline
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build pnpm db:generate

FROM deps AS build-users
ARG NEXT_PUBLIC_MIXPANEL_TOKEN
RUN pnpm --filter @makkigo/users build

FROM deps AS build-valetagents
ARG NEXT_PUBLIC_MIXPANEL_TOKEN
RUN pnpm --filter @makkigo/valetagents build

FROM deps AS build-tickets
RUN pnpm --filter @makkigo/tickets build

FROM deps AS build-admin
RUN pnpm --filter @makkigo/admin build

FROM deps AS build-landing
ARG NEXT_PUBLIC_MIXPANEL_TOKEN
RUN pnpm --filter @makkigo/landing build

FROM node:22-alpine AS users
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3001
COPY --from=build-users --chown=node:node /repo/apps/users/.next/standalone ./
COPY --from=build-users --chown=node:node /repo/apps/users/.next/static ./apps/users/.next/static
COPY --from=build-users --chown=node:node /repo/apps/users/public ./apps/users/public
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1
CMD ["node", "apps/users/server.js"]

FROM node:22-alpine AS valetagents
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build-valetagents --chown=node:node /repo/apps/valetagents/.next/standalone ./
COPY --from=build-valetagents --chown=node:node /repo/apps/valetagents/.next/static ./apps/valetagents/.next/static
COPY --from=build-valetagents --chown=node:node /repo/apps/valetagents/public ./apps/valetagents/public
COPY --from=build-valetagents --chown=node:node /repo/apps/valetagents/scripts/merchant-upload-cleanup-runner.mjs ./apps/valetagents/scripts/merchant-upload-cleanup-runner.mjs
COPY --from=build-valetagents --chown=node:node /repo/apps/valetagents/scripts/agent-notification-sync-runner.mjs ./apps/valetagents/scripts/agent-notification-sync-runner.mjs
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "apps/valetagents/server.js"]

FROM node:22-alpine AS tickets
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3002
COPY --from=build-tickets --chown=node:node /repo/apps/tickets/.next/standalone ./
COPY --from=build-tickets --chown=node:node /repo/apps/tickets/.next/static ./apps/tickets/.next/static
USER node
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3002/api/health || exit 1
CMD ["node", "apps/tickets/server.js"]

FROM node:22-alpine AS admin
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3003
COPY --from=build-admin --chown=node:node /repo/apps/admin/.next/standalone ./
COPY --from=build-admin --chown=node:node /repo/apps/admin/.next/static ./apps/admin/.next/static
USER node
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3003/api/health || exit 1
CMD ["node", "apps/admin/server.js"]

FROM node:22-alpine AS landing
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3004
COPY --from=build-landing --chown=node:node /repo/apps/landing/.next/standalone ./
COPY --from=build-landing --chown=node:node /repo/apps/landing/.next/static ./apps/landing/.next/static
COPY --from=build-landing --chown=node:node /repo/apps/landing/public ./apps/landing/public
USER node
EXPOSE 3004
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:3004/ || exit 1
CMD ["node", "apps/landing/server.js"]

FROM deps AS migrate
WORKDIR /repo/packages/database
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && pnpm exec prisma db execute --file prisma/init/init.sql"]
