FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

ARG NEXT_PUBLIC_BACKEND_URL
ENV NEXT_PUBLIC_BACKEND_URL=$NEXT_PUBLIC_BACKEND_URL
COPY . .
RUN npm run build

FROM node:24-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Standalone server embeds the build's resolved Next.js configuration.
COPY --from=builder --chown=node:node /app/.next-build/standalone ./
COPY --from=builder --chown=node:node /app/.next-build/static ./.next-build/static
COPY --from=builder --chown=node:node /app/public ./public

EXPOSE 3000
USER node

CMD ["node", "server.js"]
