# ─── X News Bot Dockerfile ─────────────────────────────────────────
# Uses Playwright's pre-built image which includes all browser deps.

FROM mcr.microsoft.com/playwright:v1.52.0-noble

WORKDIR /app

# Copy package files and install deps
COPY package.json package-lock.json* ./
RUN npm ci --production

# Copy source code
COPY src/ ./src/
COPY data/ ./data/

# browser-data is mounted as a volume (not copied)
# .env is provided via docker-compose

CMD ["node", "src/index.js"]
