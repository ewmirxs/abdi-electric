FROM node:22-alpine AS build
WORKDIR /app
ARG DATABASE_URL=postgresql://commerce:build-only@127.0.0.1:5432/commerce?schema=public
ENV DATABASE_URL=$DATABASE_URL
RUN apk add --no-cache python3 make g++
COPY package.json ./
COPY package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN npm ci
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared
RUN npm run db:generate --workspace @commerce/api
RUN npm run build --workspace @commerce/api
RUN npm prune --omit=dev

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps/api ./apps/api
USER node
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace", "@commerce/api"]
