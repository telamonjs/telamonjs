# Stage 1: Dependencies
FROM node:22.23.5-alpine3.23 AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy package files, and the Prisma schema and config: the install runs the
# `postinstall` script (`prisma generate`), which needs them
COPY package.json prisma.config.ts ./
COPY prisma ./prisma

# Install dependencies
RUN pnpm install --no-frozen-lockfile

# Stage 2: Builder
FROM node:22.23.5-alpine3.23 AS builder
WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy dependencies
COPY --from=deps /app/node_modules ./node_modules

# Copy source
COPY . .

# Generate Prisma Client
RUN pnpm prisma generate

# Build Next.js
RUN pnpm build

# Stage 3: Runner
FROM node:22.23.5-alpine3.23 AS runner
WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

ENV NODE_ENV production

# Create user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy necessary files
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
# The seed (docker-entrypoint.sh) reads the permission catalog from src/rbac.ts,
# hashes the first admin's password with src/password.ts and connects through
# the app's client (src/lib/prisma*.ts)
COPY --from=builder /app/src/rbac.ts /app/src/password.ts ./src/
COPY --from=builder /app/src/lib/prisma.ts /app/src/lib/prisma-adapter.ts ./src/lib/
COPY --from=builder /app/package.json ./package.json

# Copy entrypoint script
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

# Set correct permissions
RUN chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3001

ENV PORT 3001
ENV HOSTNAME "0.0.0.0"

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
