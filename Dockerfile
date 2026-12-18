FROM node:24-bookworm AS build
WORKDIR /srv
COPY package*.json ./
COPY frontend/package.json frontend/
COPY backend/package.json backend/
COPY backend/prisma/schema.prisma backend/prisma/schema.prisma
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY backend/prisma backend/prisma
COPY frontend frontend
RUN npm run build && npm run generate -w backend && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY --from=build /srv/ ./
COPY backend/src backend/src
COPY scripts/start.js scripts/start.js
RUN chmod -R a+rX backend/prisma backend/src frontend/dist scripts \
    && mkdir -p backend/uploads && chown node:node backend/uploads
ENV HOST=0.0.0.0 SERVE_WEB=1
USER node
EXPOSE 5173
CMD ["sh","-c","npm run migrate && exec node scripts/start.js"]
