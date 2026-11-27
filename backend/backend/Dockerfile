FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && npm ci

COPY . .

RUN DATABASE_URL=postgresql://localhost:5432/bookit_db npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "start:dev"]
