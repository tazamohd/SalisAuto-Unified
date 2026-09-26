# SALIS AUTO — the SPA, served by nginx.
#
# Built from the repository root so `packages/` is in context: the app imports
# `@salis/contract` through a Vite alias into `packages/contract/src`, and a
# build context of `app/` alone cannot see it.
# Node 22, matching NODE_VERSION in .github/workflows/ci.yml — an image
# built on a different major than CI tests on is an untested build.
FROM node:22-alpine AS build
WORKDIR /app

COPY app/package.json app/package-lock.json ./
RUN npm ci

COPY packages ../packages
COPY app/ .

# Which backend the bundle talks to. Vite inlines `import.meta.env` at build
# time, so this is a build argument and not a runtime variable — changing it
# means rebuilding the image, not restarting the container.
#
# `/api/v1` is the same-origin compose deploy, where nginx proxies `/api/` to
# the API container. Empty (the default) builds the demo bundle, which reads
# the design fixtures and needs no server at all.
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# A bare `server { }` block, so it belongs in conf.d — the base image's own
# nginx.conf supplies the surrounding `http { }`.
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
