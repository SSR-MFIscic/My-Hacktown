FROM node:20-slim

RUN apt-get update && apt-get install -y \
  git \
  curl \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3001

ENV NODE_ENV=production
ENV BUILD_DATE=20260424075734
ENV PORT=3001

CMD ["npx", "tsx", "server/index.ts"]
# cache bust Fri Apr 10 10:11:40 UTC 2026
# cache bust Fri Apr 10 10:12:21 UTC 2026
# bust Fri Apr 10 10:23:12 UTC 2026
# cache bust Fri Apr 10 10:37:38 UTC 2026
# cache bust Fri Apr 10 10:42:09 UTC 2026
# cache bust Fri Apr 10 10:49:37 UTC 2026
# cache bust Fri Apr 10 10:52:09 UTC 2026
# cache bust Fri Apr 24 07:53:20 UTC 2026
# bust Fri Apr 24 08:36:35 UTC 2026
