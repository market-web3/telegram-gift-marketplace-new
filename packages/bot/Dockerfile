FROM node:20-alpine AS base

RUN corepack enable && corepack prepare pnpm@8.15.0 --activate

FROM base AS deps
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY packages/db/package.json ./packages/db/
COPY packages/bot/package.json ./packages/bot/

RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN pnpm --filter @repo/db db:generate
RUN pnpm --filter @repo/bot build

FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 grammy

COPY --from=builder --chown=grammy:nodejs /app/packages/bot/dist ./packages/bot/dist
COPY --from=builder --chown=grammy:nodejs /app/packages/bot/package.json ./packages/bot/
COPY --from=builder --chown=grammy:nodejs /app/packages/db ./packages/db
COPY --from=builder --chown=grammy:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=grammy:nodejs /app/package.json ./

USER grammy

CMD ["node", "packages/bot/dist/index.js"]
