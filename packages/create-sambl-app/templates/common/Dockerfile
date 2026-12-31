FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1 SAMBL_DOCKER_BUILD=1
COPY . .
RUN --mount=type=cache,target=/root/.npm --mount=type=cache,target=/root/.local/share/pnpm/store \
    set -eu; \
    package="$(node -p "require('./package.json').packageManager")"; \
    case "$package" in \
      pnpm@*) npm install -g "$package" && pnpm install --frozen-lockfile ;; \
      npm@*) npm ci ;; \
      yarn@1.*) npm install -g "$package" && yarn install --frozen-lockfile ;; \
      yarn@*) npm install -g "@yarnpkg/cli-dist@${package#*@}" && yarn install --immutable ;; \
      bun@*) \
        case "$(uname -m)" in x86_64) arch=x64 ;; aarch64) arch=aarch64 ;; *) exit 1 ;; esac; \
        archive="$(npm pack --silent --ignore-scripts "@oven/bun-linux-${arch}-musl@${package#*@}")"; \
        tar -xzf "$archive" -C /usr/local/bin --strip-components=2 package/bin/bun; \
        bun install --frozen-lockfile ;; \
      *) echo "Unsupported package manager: $package" >&2; exit 1 ;; \
    esac; \
    "${package%@*}" run build

# Keep the official Node binary and its runtime libraries. Build tools stay in the first stage.
FROM alpine:3.25.1@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
RUN apk upgrade --no-cache && apk add --no-cache libstdc++ ca-certificates \
    && addgroup -g 1000 node && adduser -D -u 1000 -G node node
COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
# next
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/{{appPath}}.next/standalone ./
COPY --from=build --chown=node:node /app/{{appPath}}.next/static ./{{appPath}}.next/static
COPY --from=build --chown=node:node /app/{{appPath}}public ./{{appPath}}public
USER node
EXPOSE 3000
CMD ["node", "{{appPath}}server.js"]
# /next
# tanstack
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
COPY --from=build --chown=node:node /app/{{appPath}}.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
# /tanstack
