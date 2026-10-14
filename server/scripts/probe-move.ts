/** One-shot probe: does the movement route see the idempotency-key header? */
import { buildApp } from '../src/app'
import { createDb } from '../src/db/client'
import { loadEnv } from '../src/env'

const env = loadEnv()
const handle = createDb(env.DATABASE_URL, 2)
const app = await buildApp({ db: handle.db, env })
await app.ready()

const login = await app.inject({
  method: 'POST',
  url: '/api/v1/auth/login',
  payload: { email: 'test@salisauto.sa', password: 'Password123!' },
})
const token = login.json().token ?? login.json().data?.token
console.log('login status', login.statusCode, 'token?', Boolean(token))

const list = await app.inject({
  method: 'GET',
  url: '/api/v1/inventory',
  headers: { authorization: `Bearer ${token}` },
})
const part = list.json().rows?.[0]
console.log('part?', Boolean(part), part?._id)

for (const key of ['proof-move-1', 'proofMoveKey0001']) {
  const res = await app.inject({
    method: 'POST',
    url: `/api/v1/inventory/${part._id}/movement`,
    headers: { authorization: `Bearer ${token}`, 'idempotency-key': key },
    payload: { type: 'in', qty: 2, reason: 'probe receipt' },
  })
  console.log(key, '->', res.statusCode, res.body.slice(0, 200))
}

await app.close()
await handle.close()
process.exit(0)
