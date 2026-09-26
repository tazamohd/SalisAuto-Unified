# SALIS AUTO API.
#
# Built from the repository root, not from `server/`: the server imports
# `@salis/contract` through a tsconfig path into `packages/contract/src`, so
# the package has to sit beside it in the image exactly as it does on disk.
#
# There is no compile step. `npm start` is `tsx src/index.ts` — which is why
# `tsx` is a dependency here and not a devDependency.
# Node 22, matching NODE_VERSION in .github/workflows/ci.yml.
FROM node:22-alpine
WORKDIR /srv

# Argon2 is a native module; the alpine image has no toolchain by default.
RUN apk add --no-cache --virtual .build python3 make g++

COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force

RUN apk del .build

COPY packages ./packages
COPY server ./server

WORKDIR /srv/server

# Matches `PORT` in server/.env.example. The compose file publishes it.
EXPOSE 3001

# Non-root. The server writes nothing to disk; everything it needs is the
# database and the environment.
USER node

HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost:3001/api/v1/health || exit 1

CMD ["npm", "start"]
