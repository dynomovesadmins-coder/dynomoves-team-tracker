# Stage 1: Build the React frontend
FROM node:24-slim AS client-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production Node.js 24 server (includes native node:sqlite)
FROM node:24-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000
ENV DATA_DIR=/data

COPY server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY server/src ./server/src
COPY --from=client-builder /app/client/dist ./client/dist

RUN mkdir -p /data/uploads

EXPOSE 4000

CMD ["node", "server/src/index.js"]
