FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.12.4 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

FROM base AS builder
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm lint && pnpm typecheck && pnpm build

FROM base AS prod-deps
RUN pnpm install --prod --frozen-lockfile

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3002
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json /app/serve.mjs ./
COPY --from=builder /app/dist ./dist
USER node
EXPOSE 3002
CMD ["node", "serve.mjs"]
