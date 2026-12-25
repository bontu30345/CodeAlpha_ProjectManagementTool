FROM node:20-slim AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate

FROM base AS web
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start"]

FROM base AS socket
EXPOSE 4001
CMD ["npm", "run", "socket"]
