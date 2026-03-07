# Stage 1: Build TypeScript
FROM node:20.18-alpine AS builder

WORKDIR /app

# Copy package files first for layer caching
COPY package*.json ./

# Install all deps (including devDeps needed for tsc)
RUN npm ci

# Copy TypeScript source and config
COPY tsconfig.json index.ts ./

# Compile TypeScript to dist/
RUN npm run build

# Stage 2: Runtime
FROM node:20.18-alpine AS runtime

WORKDIR /app

# Copy package files and install production deps only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Create non-root user for security
RUN addgroup -S unl3ash && adduser -S -G unl3ash -h /home/unl3ash unl3ash \
    && chown -R unl3ash:unl3ash /app

USER unl3ash

EXPOSE 3000

CMD ["node", "dist/index.js"]

