# SPA image: Vite build served by nginx. Build context is the REPOSITORY ROOT
# (the app imports ../packages/contract), which docker-compose.yml sets.
#
# VITE_API_URL is baked in at build time. Empty (the default) keeps the app on
# its design-bundle fixtures, exactly as before; the compose stack passes
# /api/v1 so the SPA calls its own origin and nginx proxies /api/ to the api
# service (nginx.conf) — which keeps the CSP's connect-src 'self' intact.
FROM node:22-alpine AS build
WORKDIR /repo
COPY app/package.json app/package-lock.json app/
RUN npm ci --prefix app
COPY packages/contract packages/contract
COPY app app
ARG VITE_API_URL=
ENV VITE_API_URL=$VITE_API_URL
# The build gates (app/scripts/check-api-config.mjs, check-production-delivery.mjs)
# refuse a build that does not say what it is. Empty keeps the old behaviour for
# callers that set nothing; deploy/stack/docker-compose.yml passes production + 1
# for the web service it serves on WEB_DOMAINS.
ARG SALIS_BUILD_KIND=
ENV SALIS_BUILD_KIND=$SALIS_BUILD_KIND
ARG SALIS_PRODUCTION_DELIVERY=
ENV SALIS_PRODUCTION_DELIVERY=$SALIS_PRODUCTION_DELIVERY
RUN npm run build --prefix app

FROM nginx:alpine
COPY --from=build /repo/app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
