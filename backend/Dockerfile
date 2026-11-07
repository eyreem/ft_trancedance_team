FROM node:22-bookworm-slim

WORKDIR /app

ENV DATABASE_URL=postgresql://localhost:5432/bookit_db?schema=public

COPY package*.json ./

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install

COPY . .

RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "start:dev"]
