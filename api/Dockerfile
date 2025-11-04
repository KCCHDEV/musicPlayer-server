FROM oven/bun:1 AS base
WORKDIR /app

COPY package.json tsconfig.json ./
RUN bun install

COPY src ./src

ENV NODE_ENV=production
EXPOSE 3000

CMD ["bun", "run", "start"]
