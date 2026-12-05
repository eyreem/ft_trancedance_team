FROM node:22-alpine
WORKDIR /app
COPY server.mjs index.html status.css status.js ./
USER node
CMD ["node", "server.mjs"]
