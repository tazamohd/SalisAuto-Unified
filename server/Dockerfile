# SALIS AUTO API image. Build context is the REPOSITORY ROOT, because the
# server imports @salis/contract (packages/contract) and the seed reads the
# app's fixture tables (app/src/data/generated):
#
#   docker build -f server/Dockerfile .
#
# The API runs TypeScript directly through tsx (the repo's `npm start`), so
# tsx — a devDependency — stays in the runtime image.
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-slim AS deps
WORKDIR /repo
COPY packages/contract/package.json packages/contract/package-lock.json packages/contract/
COPY server/package.json server/package-lock.json server/
RUN npm ci --prefix packages/contract && npm ci --prefix server

FROM node:${NODE_VERSION}-slim AS runtime
ENV NODE_ENV=development
WORKDIR /repo/server
COPY --from=deps /repo/packages/contract/node_modules /repo/packages/contract/node_modules
COPY --from=deps /repo/server/node_modules ./node_modules
COPY packages/contract /repo/packages/contract
COPY app/src/data/generated /repo/app/src/data/generated
COPY server ./
RUN chmod +x docker-entrypoint.sh \
 && mkdir -p var/inspection-media var/documents \
 && chown -R node:node /repo/server/var
USER node
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
ENTRYPOINT ["./docker-entrypoint.sh"]
