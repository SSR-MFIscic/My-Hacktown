FROM node:20-slim

RUN apt-get update && apt-get install -y \
  git \
  curl \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN npm run build

# Verify dist was created
RUN ls -la /app/dist/ && echo "✅ dist folder exists" || echo "❌ dist folder MISSING"
RUN ls /app/dist/index.html && echo "✅ index.html exists" || echo "❌ index.html MISSING"

RUN npm prune --omit=dev

EXPOSE 3001
ENV NODE_ENV=production
ENV PORT=3001

CMD ["npx", "tsx", "server/index.ts"]
# bust Sun Apr 26 23:02:54 UTC 2026
# bust Sun Apr 26 23:08:41 UTC 2026
