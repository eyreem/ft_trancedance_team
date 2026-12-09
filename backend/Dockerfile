FROM node:22.23.4-bookworm-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN node --version && npm --version \
    && npm ci --include=dev --no-audit --no-fund --foreground-scripts

COPY . ./
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["sh", "-c", "npm run db:deploy && npm run db:seed && exec node --env-file-if-exists=.env dist/main.js"]
