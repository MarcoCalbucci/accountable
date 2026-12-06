# Built from the repo root: docker compose build frontend
FROM node:24-alpine AS build

WORKDIR /app

# The libraries first, so a change to the code doesn't install them again.
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
RUN npm ci

COPY frontend frontend
RUN npm run build --workspace frontend

FROM caddy:2-alpine
COPY frontend/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv
