FROM node:20-slim

RUN apt-get update && apt-get install -y \
  python3 \
  python3-pip \
  unzip \
  curl \
  && pip3 install gdown --break-system-packages -q \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN node scripts/download-assets.js && npm run build

EXPOSE 3001

ENV NODE_ENV=production
ENV PORT=3001

CMD ["npx", "tsx", "server/index.ts"]
