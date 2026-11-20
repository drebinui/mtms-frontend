FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY tools/dev-tools/package.json tools/dev-tools/package-lock.json ./tools/dev-tools/
RUN npm ci && npm ci --prefix tools/dev-tools
COPY tsconfig*.json vite.config.ts vitest.config.ts index.html ./
COPY src ./src
COPY tests ./tests
COPY public ./public
COPY scripts ./scripts
COPY tools/dev-tools/*.mjs ./tools/dev-tools/
COPY docs/contracts ./docs/contracts
COPY ops/frontend/compatibility.json ./ops/frontend/compatibility.json
ARG FRONTEND_REVISION=working-tree
RUN npm run api:check && npm run build \
    && FRONTEND_REVISION="$FRONTEND_REVISION" node scripts/release-metadata.mjs

FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS runtime
RUN addgroup -g 10001 mtms && adduser -D -H -u 10001 -G mtms mtms \
    && mkdir -p /srv/retained/assets /config /data \
    && chown -R mtms:mtms /srv/retained /config /data
COPY --from=build /app/dist /srv/site
COPY ops/frontend/Caddyfile /etc/caddy/Caddyfile
COPY --chmod=755 ops/frontend/start.sh /usr/local/bin/mtms-frontend
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["/usr/local/bin/mtms-frontend"]
