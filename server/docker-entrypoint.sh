#!/bin/sh
# Container start: migrate (as DATABASE_ADMIN_URL's owner), optionally seed the
# demo tenant on a still-empty database, then serve. Migrations are idempotent;
# seed.ts is not (fixed ids), so it runs only while no organization exists —
# a restart must neither crash-loop on it nor reset demo passwords.
set -eu

node --import tsx scripts/migrate.ts

# Local/demo stacks only. seed.ts and set-demo-passwords.ts both refuse to run
# with NODE_ENV=production, so this can never touch a real deployment's data.
if [ "${SALIS_SEED_DEMO:-false}" = "true" ]; then
  if node --input-type=module -e "
    import postgres from 'postgres'
    const sql = postgres(process.env.DATABASE_ADMIN_URL, { max: 1 })
    const [{ n }] = await sql\`select count(*)::int as n from organizations\`
    await sql.end()
    process.exit(n === 0 ? 0 : 1)
  "; then
    node --import tsx scripts/seed.ts
    node --import tsx scripts/set-demo-passwords.ts
  else
    echo "demo seed skipped: database already has data"
  fi
fi

exec node --import tsx src/index.ts
