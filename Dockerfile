# Dockerfile for INGRAIN MEET AI Node.js Backend & React Frontend
FROM node:22-alpine

WORKDIR /app

# Install build tools for better-sqlite3 native compilation
RUN apk add --no-cache python3 make g++ sqlite

COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY . .

# Build Vite frontend bundle
RUN npm run build

EXPOSE 3000

ENV PORT=3000
ENV NODE_ENV=production

CMD ["node", "server.ts"]
