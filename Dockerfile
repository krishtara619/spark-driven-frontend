# The console and the driver page, served by Caddy. The proxy rules (Caddyfile) are mounted on the box.
FROM node:22-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/console/package.json apps/console/
COPY apps/driver/package.json apps/driver/
COPY packages/api/package.json packages/api/
COPY packages/theme/package.json packages/theme/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build -w @spark/console && npm run build -w @spark/driver

FROM caddy:2-alpine
COPY --from=build /src/apps/console/dist /srv/console
COPY --from=build /src/apps/driver/dist /srv/driver
