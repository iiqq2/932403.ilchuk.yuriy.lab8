FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && install -d -o node -g node /app/data

COPY server.js database.js schema.sql seed.js ./
COPY models/ ./models/
COPY routes/ ./routes/
COPY public/ ./public/

USER node
EXPOSE 3000
CMD ["node", "server.js"]
