# Build context is the repository root:  docker build -f apps/bot/Dockerfile .
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/bot/package.json apps/bot/
RUN pnpm install --frozen-lockfile --filter @fisusu-social/bot...
COPY apps/bot apps/bot
RUN pnpm --filter @fisusu-social/bot build \
 && pnpm --filter @fisusu-social/bot deploy --prod --legacy /out

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production BOT_DB_PATH=/data/bot.sqlite PORT=4100
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/package.json ./package.json
COPY --from=build /repo/apps/bot/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:4100/health >/dev/null 2>&1 || [ $? -eq 8 ] || exit 1
CMD ["node", "dist/main.js"]
