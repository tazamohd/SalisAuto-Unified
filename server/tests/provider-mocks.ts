/** Local HTTP mocks of each external provider, for the contract tests.
 *
 *  Each mock speaks the slice of the provider's real API that our live adapter
 *  calls — same paths, same auth scheme, same response shapes — and records
 *  every request, so a test can assert both what the adapter *sent* and what it
 *  did with the answer. The live adapters are pointed at these through their
 *  ordinary base-URL environment keys; no adapter has a test-only code path.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { createServer as createTcpServer, type Server as TcpServer, type Socket } from 'node:net'
import type { AddressInfo } from 'node:net'
import { createHash, randomBytes } from 'node:crypto'

export interface RecordedRequest {
  method: string
  path: string
  headers: IncomingMessage['headers']
  body: string
}

interface HttpMock {
  url: string
  requests: RecordedRequest[]
  close(): Promise<void>
}

async function listen(server: Server | TcpServer): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  return (server.address() as AddressInfo).port
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

async function httpMock(
  handler: (req: IncomingMessage, body: string, res: ServerResponse, url: URL) => void | Promise<void>,
): Promise<HttpMock & { server: Server }> {
  const requests: RecordedRequest[] = []
  const server = createServer(async (req, res) => {
    const body = await readBody(req)
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    requests.push({ method: req.method ?? 'GET', path: url.pathname + url.search, headers: req.headers, body })
    try {
      await handler(req, body, res, url)
    } catch (error) {
      json(res, 500, { message: String(error) })
    }
  })
  const port = await listen(server)
  return {
    server,
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

/* ------------------------------------------------------------------ Moyasar */

export interface MoyasarMock extends HttpMock {
  /** The customer completes the hosted page / 3-DS challenge. */
  pay(ref: string, options?: { amount?: number; fail?: boolean }): void
  payments: Map<string, Record<string, unknown>>
  invoices: Map<string, Record<string, unknown>>
  /** Make the next refund call fail with this HTTP status. */
  failNextRefund(status: number): void
  /** What becomes of the next create-payment requests, in order:
   *   - `charged_then_dropped`: the payment is made (or found), the connection dies;
   *   - `charged_then_500`: the payment is made (or found), the answer is a 500;
   *   - `not_charged_503`: nothing is made, the answer is a 503;
   *   - `used_given_id`: a 400 of that type, whatever is on file;
   *   - `rate_limited`: nothing is made, the answer is a 429. */
  onNextCharges(...faults: ChargeFault[]): void
}

export type ChargeFault =
  | 'charged_then_dropped'
  | 'charged_then_500'
  | 'not_charged_503'
  | 'used_given_id'
  | 'rate_limited'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export async function startMoyasarMock(secretKey: string): Promise<MoyasarMock> {
  const payments = new Map<string, Record<string, unknown>>()
  const invoices = new Map<string, Record<string, unknown>>()
  let refundFailure: number | null = null
  const chargeFaults: ChargeFault[] = []
  const expectedAuth = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`
  let seq = 0
  const id = (prefix: string) => `${prefix}_${(++seq).toString().padStart(6, '0')}${randomBytes(3).toString('hex')}`

  const mock = await httpMock((req, body, res, url) => {
    if (req.headers.authorization !== expectedAuth) {
      return json(res, 401, { type: 'authentication_error', message: 'Invalid authorization credentials' })
    }
    const parts = url.pathname.split('/').filter(Boolean) // ['v1', 'payments', id?, 'refund'?]
    const input = body ? (JSON.parse(body) as Record<string, unknown>) : {}
    if (parts[1] === 'invoices' && req.method === 'POST' && parts.length === 2) {
      const invoice = {
        id: id('inv'),
        status: 'initiated',
        amount: input.amount,
        currency: input.currency,
        description: input.description,
        callback_url: input.callback_url,
        metadata: input.metadata,
        url: `https://checkout.moyasar.test/invoices/${seq}`,
        payments: [] as Record<string, unknown>[],
      }
      invoices.set(invoice.id, invoice)
      return json(res, 201, invoice)
    }
    if (parts[1] === 'invoices' && req.method === 'GET' && parts[2]) {
      const invoice = invoices.get(parts[2])
      return invoice ? json(res, 200, invoice) : json(res, 404, { type: 'record_not_found' })
    }
    if (parts[1] === 'payments' && req.method === 'POST' && parts.length === 2) {
      const source = input.source as { type?: string; token?: string } | undefined
      if (source?.type !== 'token' || !source.token) {
        return json(res, 400, { type: 'invalid_request_error', message: 'source is invalid' })
      }
      /* docs.moyasar.com/api/idempotency: the payment's id is the `given_id`;
       * sent again it returns that payment, and for a different payment it is
       * a 400 `used_given_id`. */
      const givenId = input.given_id
      if (givenId !== undefined && !(typeof givenId === 'string' && UUID.test(givenId))) {
        return json(res, 400, { type: 'validation_error', message: 'Data validation failed', errors: { given_id: ['invalid'] } })
      }
      const fault = chargeFaults.shift()
      if (fault === 'not_charged_503') return json(res, 503, { type: 'api_error', message: 'unavailable' })
      if (fault === 'rate_limited') return json(res, 429, { type: 'rate_limit_error', message: 'too many requests' })
      const used = () => json(res, 400, { type: 'used_given_id', message: 'given_id is already used' })
      if (fault === 'used_given_id') return used()
      const answer = (payment: Record<string, unknown>) => {
        if (fault === 'charged_then_dropped') return void res.destroy()
        if (fault === 'charged_then_500') return json(res, 500, { type: 'api_error', message: 'unexpected' })
        return json(res, 201, payment)
      }
      const existing = typeof givenId === 'string' ? payments.get(givenId) : undefined
      if (existing) {
        return existing.amount === input.amount && existing.currency === input.currency ? answer(existing) : used()
      }
      const payment = {
        id: typeof givenId === 'string' ? givenId : id('pay'),
        status: 'initiated',
        amount: input.amount,
        currency: input.currency,
        refunded: 0,
        metadata: input.metadata,
        invoice_id: null,
        source: { type: 'token', transaction_url: `https://3ds.moyasar.test/${seq}`, message: null },
      }
      payments.set(payment.id, payment)
      return answer(payment)
    }
    if (parts[1] === 'payments' && req.method === 'GET' && parts.length === 2) {
      return json(res, 200, { payments: [...payments.values()] })
    }
    if (parts[1] === 'payments' && req.method === 'GET' && parts[2]) {
      const payment = payments.get(parts[2])
      return payment ? json(res, 200, payment) : json(res, 404, { type: 'record_not_found' })
    }
    if (parts[1] === 'payments' && req.method === 'POST' && parts[3] === 'refund') {
      const payment = payments.get(parts[2] ?? '')
      if (!payment) return json(res, 404, { type: 'record_not_found' })
      if (refundFailure) {
        const status = refundFailure
        refundFailure = null
        return json(res, status, { type: 'api_error', message: 'refund declined by issuer' })
      }
      const amount = Number(input.amount)
      const refunded = Number(payment.refunded ?? 0) + amount
      if (refunded > Number(payment.amount)) return json(res, 400, { message: 'amount exceeds' })
      payment.refunded = refunded
      payment.status = refunded >= Number(payment.amount) ? 'refunded' : 'paid'
      return json(res, 200, payment)
    }
    return json(res, 404, { type: 'not_found' })
  })

  return {
    ...mock,
    payments,
    invoices,
    failNextRefund(status) {
      refundFailure = status
    },
    onNextCharges(...faults) {
      chargeFaults.push(...faults)
    },
    pay(ref, options = {}) {
      const invoice = invoices.get(ref)
      if (invoice) {
        const payment = {
          id: id('pay'),
          status: options.fail ? 'failed' : 'paid',
          amount: options.amount ?? invoice.amount,
          currency: invoice.currency,
          refunded: 0,
          invoice_id: invoice.id,
          metadata: invoice.metadata,
          source: { type: 'creditcard', message: options.fail ? 'INSUFFICIENT_FUNDS' : 'APPROVED' },
        }
        payments.set(payment.id, payment)
        ;(invoice.payments as Record<string, unknown>[]).push(payment)
        invoice.status = options.fail ? 'initiated' : 'paid'
        return
      }
      const payment = payments.get(ref)
      if (!payment) throw new Error(`no such mock checkout ${ref}`)
      payment.status = options.fail ? 'failed' : 'paid'
      if (options.amount) payment.amount = options.amount
      if (options.fail) (payment.source as Record<string, unknown>).message = 'INSUFFICIENT_FUNDS'
    },
  }
}

/* ----------------------------------------------------------------- Unifonic */

export interface UnifonicMock extends HttpMock {
  sms: { recipient: string; body: string; senderId: string; messageId: string }[]
  whatsapp: { recipient: string; template: string; language: string; params: string[]; messageId: string }[]
  failNext(status: number): void
}

export async function startUnifonicMock(appSid: string, whatsapp: { publicId: string; secret: string }): Promise<UnifonicMock> {
  const sms: UnifonicMock['sms'] = []
  const wa: UnifonicMock['whatsapp'] = []
  let failure: number | null = null
  let seq = 1000
  const mock = await httpMock((req, body, res, url) => {
    if (failure) {
      const status = failure
      failure = null
      return json(res, status, { success: false, message: 'provider error', errorCode: 'ER-00' })
    }
    if (url.pathname === '/rest/SMS/messages' && req.method === 'POST') {
      const form = new URLSearchParams(body)
      if (form.get('AppSid') !== appSid) {
        return json(res, 401, { success: false, message: 'Wrong AppSid', errorCode: 'ER-01' })
      }
      const messageId = String(++seq)
      sms.push({
        recipient: form.get('Recipient') ?? '',
        body: form.get('Body') ?? '',
        senderId: form.get('SenderID') ?? '',
        messageId,
      })
      return json(res, 200, {
        success: true,
        message: '',
        errorCode: 'ER-00',
        data: { MessageID: Number(messageId), CorrelationID: '', Status: 'Queued', NumberOfUnits: 1, Cost: 0.05 },
      })
    }
    if (url.pathname === '/v1/messages' && req.method === 'POST') {
      if (req.headers.publicid !== whatsapp.publicId || req.headers.secret !== whatsapp.secret) {
        return json(res, 401, { message: 'unauthorized' })
      }
      const input = JSON.parse(body) as {
        recipient: { contact: string; channel: string }
        content: { type: string; name: string; language: { code: string }; components: { parameters: { text: string }[] }[] }
      }
      const messageId = `wa-${++seq}`
      wa.push({
        recipient: input.recipient.contact,
        template: input.content.name,
        language: input.content.language.code,
        params: input.content.components.flatMap((c) => c.parameters.map((p) => p.text)),
        messageId,
      })
      return json(res, 202, { messageId, status: 'queued' })
    }
    return json(res, 404, { message: 'not found' })
  })
  return { ...mock, sms, whatsapp: wa, failNext: (status) => void (failure = status) }
}

/* --------------------------------------------------------------------- SMTP */

export interface SmtpMock {
  host: string
  port: number
  messages: { from: string; to: string[]; data: string }[]
  /** Refuses the next `count` RCPT TO commands with `reply`: a 5xx is a
   *  permanent bounce, a 4xx a temporary deferral. Lets a suite prove what the
   *  API records — and does not record — when the relay says no. */
  refuseNext(count: number, reply?: string): void
  close(): Promise<void>
}

/** A minimal RFC 5321 server: enough of EHLO/AUTH/MAIL/RCPT/DATA/QUIT for
 *  nodemailer to deliver to. It advertises no STARTTLS, which is why the
 *  suite sets `SMTP_REQUIRE_TLS=false`. */
export async function startSmtpMock(credentials?: { user: string; pass: string }): Promise<SmtpMock> {
  const messages: SmtpMock['messages'] = []
  const sockets = new Set<Socket>()
  let refusals = 0
  let refusalReply = '550 5.1.1 No such user here'
  const server = createTcpServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
    let buffer = ''
    let inData = false
    let current: { from: string; to: string[]; data: string } = { from: '', to: [], data: '' }
    const reply = (line: string) => socket.write(`${line}\r\n`)
    reply('220 smtp.mock ESMTP ready')
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8')
      let index: number
      while ((index = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, index)
        buffer = buffer.slice(index + 2)
        if (inData) {
          if (line === '.') {
            inData = false
            messages.push(current)
            current = { from: '', to: [], data: '' }
            reply('250 2.0.0 queued')
          } else {
            current.data += `${line.startsWith('..') ? line.slice(1) : line}\r\n`
          }
          continue
        }
        const verb = line.slice(0, 4).toUpperCase()
        if (verb === 'EHLO' || verb === 'HELO') {
          socket.write('250-smtp.mock\r\n250-AUTH PLAIN LOGIN\r\n250 8BITMIME\r\n')
        } else if (verb === 'AUTH') {
          const [, mechanism, initial] = line.split(' ')
          if (mechanism?.toUpperCase() === 'PLAIN' && initial) {
            const [, user, pass] = Buffer.from(initial, 'base64').toString('utf8').split('\u0000')
            const ok = !credentials || (user === credentials.user && pass === credentials.pass)
            reply(ok ? '235 2.7.0 Authentication successful' : '535 5.7.8 Authentication failed')
          } else {
            reply('504 5.5.4 Unsupported mechanism')
          }
        } else if (verb === 'MAIL') {
          current.from = line.replace(/^MAIL FROM:\s*/i, '').replace(/[<>]/g, '').split(' ')[0] ?? ''
          reply('250 2.1.0 OK')
        } else if (verb === 'RCPT') {
          if (refusals > 0) {
            refusals -= 1
            reply(refusalReply)
          } else {
            current.to.push(line.replace(/^RCPT TO:\s*/i, '').replace(/[<>]/g, '').split(' ')[0] ?? '')
            reply('250 2.1.5 OK')
          }
        } else if (verb === 'DATA') {
          inData = true
          reply('354 End data with <CR><LF>.<CR><LF>')
        } else if (verb === 'QUIT') {
          reply('221 2.0.0 Bye')
          socket.end()
        } else if (verb === 'RSET' || verb === 'NOOP') {
          reply('250 OK')
        } else {
          reply('502 5.5.2 Command not recognized')
        }
      }
    })
  })
  const port = await listen(server)
  return {
    host: '127.0.0.1',
    refuseNext: (count, replyLine) => {
      refusals = count
      if (replyLine) refusalReply = replyLine
    },
    port,
    messages,
    close: () =>
      new Promise<void>((resolve) => {
        for (const socket of sockets) socket.destroy()
        server.close(() => resolve())
      }),
  }
}

/* ----------------------------------------------------------------------- S3 */

export interface S3Mock extends HttpMock {
  objects: Map<string, { body: Buffer; contentType: string }>
}

/** Path-style S3: `PUT/GET/DELETE /<bucket>/<key>`. Verifies that every
 *  request carries a SigV4 `Authorization` header or presigned query naming
 *  the configured access key — enough to prove the adapter signs, not a
 *  re-implementation of AWS's verifier. */
export async function startS3Mock(accessKeyId: string): Promise<S3Mock> {
  const objects = new Map<string, { body: Buffer; contentType: string }>()
  const requests: RecordedRequest[] = []
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    const body = Buffer.concat(chunks)
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    requests.push({ method: req.method ?? 'GET', path: url.pathname + url.search, headers: req.headers, body: '' })
    const authorization = String(req.headers.authorization ?? '')
    const credential = url.searchParams.get('X-Amz-Credential') ?? ''
    const signed =
      (authorization.startsWith('AWS4-HMAC-SHA256') && authorization.includes(`Credential=${accessKeyId}/`)) ||
      (credential.startsWith(`${accessKeyId}/`) && url.searchParams.has('X-Amz-Signature'))
    if (!signed) {
      res.writeHead(403, { 'content-type': 'application/xml' })
      return res.end('<Error><Code>AccessDenied</Code></Error>')
    }
    const key = decodeURIComponent(url.pathname.slice(1))
    if (req.method === 'PUT') {
      objects.set(key, { body, contentType: String(req.headers['content-type'] ?? 'application/octet-stream') })
      res.writeHead(200, { etag: `"${createHash('md5').update(body).digest('hex')}"` })
      return res.end()
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const object = objects.get(key)
      if (!object) {
        res.writeHead(404, { 'content-type': 'application/xml' })
        return res.end('<Error><Code>NoSuchKey</Code></Error>')
      }
      res.writeHead(200, { 'content-type': object.contentType, 'content-length': String(object.body.length) })
      return res.end(req.method === 'HEAD' ? undefined : object.body)
    }
    if (req.method === 'DELETE') {
      objects.delete(key)
      res.writeHead(204)
      return res.end()
    }
    res.writeHead(405)
    res.end()
  })
  const port = await listen(server)
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    objects,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

/** The most recent recorded request matching `predicate`. */
export function lastRequest(mock: { requests: RecordedRequest[] }, predicate: (r: RecordedRequest) => boolean) {
  return [...mock.requests].reverse().find(predicate)
}

export { httpMock, json }
