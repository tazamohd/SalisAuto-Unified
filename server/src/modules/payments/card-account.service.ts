/** A workshop's card accounts: which account a request uses, whether a branch
 *  takes card payment, and the owner's rules for changing either. Queries are
 *  in `card-account.repository.ts`.
 *
 *  **Which account.** A new payment goes to the account linked to the invoice's
 *  own branch, and to no other: no branch, no link or an account that is not
 *  ready means no card payment. Nothing about the payer or the staff member is
 *  asked. From then on the payment's own `account_ref` decides, whatever the
 *  branch is linked to by the time a notice, a check or a refund comes.
 *
 *  **When an account is ready.** The deployment's switch is `moyasar` with a
 *  return address, the account's three keys are stored and usable here, Moyasar
 *  accepted those keys, the workshop has a VAT number, and its owner turned the
 *  account on and has not closed it. Losing any of them stops new checkouts
 *  only; money already taken is still read, reconciled and refunded. */
import { createHash } from 'node:crypto'
import { ulid } from 'ulid'
import type { CardAccountKeys, CardAccountsSetup, CardAccountView, CardPaymentBlockerCode, LocalizedMessage } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, conflict, externalDependencyUnavailable, forbidden, notFound, ruleViolated } from '../../http/errors'
import type { IntegrationConfig } from '../../integrations/config'
import { ProviderFailure, type FetchLike } from '../../integrations/http'
import { credentialsDigestOf, type IntegrationRecord } from '../../integrations/center/service'
import {
  fixedGateways,
  mockGateway,
  moyasarGateway,
  PaymentsUnavailable,
  pingMoyasar,
  unconfiguredGateway,
  type CheckoutMode,
  type MoyasarKeys,
  type PaymentGateway,
  type WorkshopGateways,
} from '../../integrations/payments'
import { assertNotImpersonating } from '../../security/impersonation'
import type { SecretBox } from '../../security/secretbox'
import * as repo from './card-account.repository'

export interface CardAccountDeps {
  db: Database
  config: IntegrationConfig
  appEnv: string
  sealer: () => SecretBox | null
  fetchImpl?: FetchLike
}

const SECRET = 'MOYASAR_SECRET_KEY'
const PUBLISHABLE = 'MOYASAR_PUBLISHABLE_KEY'
const WEBHOOK = 'MOYASAR_WEBHOOK_SECRET'

/** A shorter webhook secret is refused: it is all a webhook proves itself with. */
export const WEBHOOK_SECRET_MIN = 16
const WEBHOOK_CODE_TTL_MS = 30 * 60_000
/** How long a card charge whose answer never came may still turn out paid. */
const UNCONFIRMED_CHARGE_MS = 7 * 24 * 60 * 60_000
const VAT_NUMBER = /^3\d{13}3$/

/** Each account's own notification address. */
export const webhookPathFor = (orgId: string, accountId: string) =>
  `/api/v1/webhooks/payments/moyasar/${orgId}/${accountId}`

const BLOCKERS: Record<CardPaymentBlockerCode, LocalizedMessage> = {
  deployment_off: {
    en: 'Card payment is switched off for this whole system.',
    ar: 'الدفع بالبطاقة متوقف في هذا النظام بأكمله.',
  },
  return_address_missing: {
    en: 'The system has no return address for payers yet. Your administrator has to set it.',
    ar: 'لا يوجد في النظام عنوان لعودة الدافع بعد. يجب على مسؤول النظام ضبطه.',
  },
  closed: {
    en: 'This account is closed to new payments. Its keys are kept for refunds.',
    ar: 'هذا الحساب مغلق أمام الدفعات الجديدة. تبقى مفاتيحه محفوظة لعمليات الاسترداد.',
  },
  keys_missing: {
    en: 'The three Moyasar keys of this account are not stored.',
    ar: 'مفاتيح «ميسر» الثلاثة لهذا الحساب غير محفوظة.',
  },
  keys_unusable: {
    en: 'The stored Moyasar keys cannot be used here. Enter live keys of one account again.',
    ar: 'لا يمكن استخدام مفاتيح «ميسر» المحفوظة هنا. أدخل من جديد مفاتيح فعلية من حساب واحد.',
  },
  check_needed: {
    en: 'The connection check has not passed for the stored keys.',
    ar: 'لم ينجح فحص الاتصال للمفاتيح المحفوظة.',
  },
  vat_missing: {
    en: 'This workshop has no valid VAT registration number on its record.',
    ar: 'لا يوجد في سجل هذه الورشة رقم تسجيل صحيح في ضريبة القيمة المضافة.',
  },
  switched_off: {
    en: 'The workshop owner has not turned this account on.',
    ar: 'لم يُفعّل مالك الورشة هذا الحساب.',
  },
}

const OTHER_ACCOUNT: LocalizedMessage = {
  en: 'These keys do not open the Moyasar account that took this account’s payments, so its refunds would stop working. Add them as a new account, and close this one. Nothing was changed.',
  ar: 'هذه المفاتيح لا تفتح حساب «ميسر» الذي استلم دفعات هذا الحساب، وستتوقف عمليات الاسترداد لو استُبدلت. أضفها كحساب جديد، وأغلق هذا الحساب. لم يتغير شيء.',
}
const UNVERIFIED: LocalizedMessage = {
  en: 'Moyasar did not accept the secret key, or could not be reached, so it could not be confirmed which account the key belongs to. Check that this server’s address is in the account’s Allowed IPs, then try again. Nothing was changed.',
  ar: 'لم تقبل «ميسر» المفتاح السري أو تعذر الوصول إليها، فلم يمكن التأكد من الحساب الذي يخصه المفتاح. تأكد من أن عنوان هذا الخادم ضمن عناوين IP المسموح بها في الحساب ثم أعد المحاولة. لم يتغير شيء.',
}
const CHANGED_MEANWHILE: LocalizedMessage = {
  en: 'Card payment changed while this was being saved. Try again.',
  ar: 'تغيّر إعداد الدفع بالبطاقة أثناء الحفظ. أعد المحاولة.',
}
const NO_SEALING_KEY: LocalizedMessage = {
  en: 'This deployment has no credential encryption key set, so the keys cannot be stored sealed, and they will not be stored in clear. Set AUTH_ENCRYPTION_KEY first.',
  ar: 'لا يوجد مفتاح تشفير لبيانات الاعتماد في هذا النظام، لذلك لا يمكن تخزين المفاتيح مشفّرة، ولن تُخزَّن بشكل مكشوف. اضبط AUTH_ENCRYPTION_KEY أولًا.',
}
const IS_CLOSED: LocalizedMessage = {
  en: 'This account is closed. Open it again first.',
  ar: 'هذا الحساب مغلق. أعد فتحه أولًا.',
}
const HAS_PAYMENTS: LocalizedMessage = {
  en: 'This account has payments on record, so it can be closed but not removed: its keys are needed for refunds.',
  ar: 'لهذا الحساب دفعات مسجلة، فيمكن إغلاقه ولا يمكن حذفه: مفاتيحه لازمة لعمليات الاسترداد.',
}
const NAME_TAKEN: LocalizedMessage = {
  en: 'Another account already has this name.',
  ar: 'يوجد حساب آخر بهذا الاسم.',
}
const alreadyStored = (name: string): LocalizedMessage => ({
  en: `These keys open a Moyasar account that is already here as “${name}”. Replace the keys there instead.`,
  ar: `هذه المفاتيح تفتح حساب «ميسر» موجودًا هنا باسم «${name}». استبدل المفاتيح هناك.`,
})

/** Why a branch takes no card payment, in words a payer may read too. */
export const NO_INVOICE_BRANCH: LocalizedMessage = {
  en: 'This invoice belongs to no branch, so it cannot be paid by card. Please pay at the workshop.',
  ar: 'هذه الفاتورة غير مرتبطة بأي فرع، فلا يمكن دفعها بالبطاقة. يرجى الدفع في الورشة.',
}
export const BRANCH_MISMATCH: LocalizedMessage = {
  en: 'This invoice is filed under another branch than the work it bills, so it cannot be paid by card. Please pay at the workshop.',
  ar: 'هذه الفاتورة مسجلة على فرع غير فرع العمل الذي تخصه، فلا يمكن دفعها بالبطاقة. يرجى الدفع في الورشة.',
}

/** Keys, the switch and the check are the workshop owner's alone: not a
 *  manager, not the platform, and not anyone acting as the owner. */
export function mayManageCardAccount(principal: Principal): boolean {
  return principal.role === 'owner' && principal.scope !== 'platform' && !principal.impersonation
}

export function assertWorkshopOwner(principal: Principal): void {
  assertNotImpersonating(principal, 'credentials')
  if (mayManageCardAccount(principal)) return
  const messages = {
    en: 'Only the workshop owner can change card payment settings.',
    ar: 'مالك الورشة وحده يمكنه تغيير إعدادات الدفع بالبطاقة.',
  }
  throw forbidden(messages)
}

const testKey = (key: string) => /^(sk|pk)_test_/.test(key)
const deploysReal = (appEnv: string) => appEnv === 'production' || appEnv === 'delivery'

/** What is wrong with a key set here, or null. Names fields, never values. */
export function keyProblem(keys: MoyasarKeys, appEnv: string): (LocalizedMessage & { field: string }) | null {
  const secret = /^sk_(test|live)_\S+$/.exec(keys.secretKey)
  const publishable = /^pk_(test|live)_\S+$/.exec(keys.publishableKey)
  if (!secret) {
    return { field: SECRET, en: `${SECRET} must start with sk_test_ or sk_live_.`, ar: `يجب أن يبدأ ${SECRET} بـ sk_test_ أو sk_live_.` }
  }
  if (!publishable) {
    return { field: PUBLISHABLE, en: `${PUBLISHABLE} must start with pk_test_ or pk_live_.`, ar: `يجب أن يبدأ ${PUBLISHABLE} بـ pk_test_ أو pk_live_.` }
  }
  if (secret[1] !== publishable[1]) {
    return { field: PUBLISHABLE, en: 'One key is a test key and the other is live. Use a matching pair.', ar: 'أحد المفتاحين تجريبي والآخر فعلي. استخدم زوجًا متطابقًا.' }
  }
  if (deploysReal(appEnv) && testKey(keys.secretKey)) {
    return { field: SECRET, en: 'Test keys are not accepted here, because no money would move. Use live keys.', ar: 'لا تُقبل المفاتيح التجريبية هنا لأنه لا تنتقل بها أي أموال. استخدم المفاتيح الفعلية.' }
  }
  if (keys.webhookSecret.length < WEBHOOK_SECRET_MIN || /\s/.test(keys.webhookSecret)) {
    return { field: WEBHOOK, en: `${WEBHOOK} must be at least ${WEBHOOK_SECRET_MIN} characters with no spaces.`, ar: `يجب ألا يقل ${WEBHOOK} عن ${WEBHOOK_SECRET_MIN} حرفًا دون مسافات.` }
  }
  return null
}

function keysFrom(values: Record<string, string>): MoyasarKeys {
  return {
    secretKey: (values[SECRET] ?? '').trim(),
    publishableKey: (values[PUBLISHABLE] ?? '').trim(),
    webhookSecret: (values[WEBHOOK] ?? '').trim(),
  }
}

/** The stored key set, opened. Null when there is none or it cannot be read. */
function openKeys(deps: CardAccountDeps, row: repo.CardAccountRow | undefined): MoyasarKeys | null {
  const box = deps.sealer()
  if (!row?.credentialsSealed || !box) return null
  try {
    const keys = keysFrom(JSON.parse(box.open(row.credentialsSealed)) as Record<string, string>)
    return keys.secretKey && keys.publishableKey && keys.webhookSecret ? keys : null
  } catch {
    return null
  }
}

function blockersFor(
  deps: CardAccountDeps,
  row: repo.CardAccountRow | undefined,
  vatNumber: string | null,
): CardPaymentBlockerCode[] {
  const mode = deps.config.PAYMENT_GATEWAY
  if (mode === 'mock') return []
  if (mode !== 'moyasar') return ['deployment_off']
  const found: CardPaymentBlockerCode[] = []
  if (!deps.config.paymentsConfigured) found.push('return_address_missing')
  if (row?.closedAt) found.push('closed')
  const keys = openKeys(deps, row)
  if (!keys) found.push('keys_missing')
  else if (keyProblem(keys, deps.appEnv)) found.push('keys_unusable')
  else if (!row?.healthOk || row.checkedDigest !== row.credentialsDigest) found.push('check_needed')
  if (!VAT_NUMBER.test((vatNumber ?? '').trim())) found.push('vat_missing')
  if (!row?.paymentsEnabled) found.push('switched_off')
  return found
}

const asSystem = <T>(deps: CardAccountDeps, orgId: string, read: (tx: Tx) => Promise<T>) =>
  withTenant(deps.db, systemPrincipal(orgId, 'card-account'), read)

function gatewayFrom(deps: CardAccountDeps, keys: MoyasarKeys, row?: repo.CardAccountRow): PaymentGateway {
  const gateway = moyasarGateway(
    keys,
    {
      apiBase: deps.config.MOYASAR_API_BASE,
      returnUrl: deps.config.PAYMENT_CALLBACK_URL,
      currency: deps.config.PAYMENT_CURRENCY,
    },
    deps.fetchImpl,
  )
  if (!row) return gateway
  return {
    ...gateway,
    accountRef: row.id,
    async assertAccountUnchanged(tx: Tx) {
      const now = await repo.findCardAccount(tx, row.orgId, row.id, 'share')
      if (now?.credentialsDigest !== row.credentialsDigest) throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
    },
  }
}

/** The branch an invoice may be paid into, or a refusal. An invoice filed
 *  under another branch than its job card or estimate is refused rather than
 *  guessed about: one of the two would be the wrong bank account. */
export function payableBranchOf(invoice: NonNullable<repo.InvoiceBranchRow>): string {
  if (!invoice.branchId) throw ruleViolated(NO_INVOICE_BRANCH.en, 'branchId', NO_INVOICE_BRANCH)
  const source = invoice.jobBranchId ?? invoice.estimateBranchId ?? invoice.branchId
  if (source !== invoice.branchId) throw ruleViolated(BRANCH_MISMATCH.en, 'branchId', BRANCH_MISMATCH)
  return invoice.branchId
}

/** Reads the invoice's branch as the server, so that a staff member who cannot
 *  see the job card is not told the two agree. */
export async function invoiceCardBranch(db: Database, orgId: string, invoiceRef: string): Promise<string> {
  const invoice = await withTenant(db, systemPrincipal(orgId, 'card-account'), (tx) =>
    repo.findInvoiceBranch(tx, orgId, invoiceRef),
  )
  if (!invoice) throw notFound('Invoice')
  return payableBranchOf(invoice)
}

/** The invoices a customer owes on whose own branch takes cards now. */
export async function cardPayableInvoices(
  db: Database,
  gateways: WorkshopGateways,
  orgId: string,
  customerId: string,
): Promise<{ invoiceIds: string[]; mock: boolean }> {
  const owed = await withTenant(db, systemPrincipal(orgId, 'card-account'), (tx) =>
    repo.listOwedInvoiceBranches(tx, orgId, customerId),
  )
  const branchOf = new Map<string, string>()
  for (const invoice of owed) {
    try {
      branchOf.set(invoice.id, payableBranchOf(invoice))
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
    }
  }
  const offered = new Set<string>()
  let mock = false
  for (const branchId of new Set(branchOf.values())) {
    try {
      mock = (await gateways.forBranch(orgId, branchId)).publicConfig().mock || mock
      offered.add(branchId)
    } catch (error) {
      if (!(error instanceof PaymentsUnavailable)) throw error
    }
  }
  return { invoiceIds: [...branchOf].filter(([, branchId]) => offered.has(branchId)).map(([id]) => id), mock }
}

/** The gateways of a deployment: one per card account of each workshop. */
export function workshopGateways(deps: CardAccountDeps): WorkshopGateways {
  const mode = deps.config.PAYMENT_GATEWAY
  if (mode !== 'moyasar') {
    return fixedGateways(mode === 'mock' ? mockGateway(deps.config.PAYMENT_CURRENCY) : unconfiguredGateway())
  }
  const none = unconfiguredGateway()
  const usable = (row: repo.CardAccountRow | undefined) => {
    const keys = openKeys(deps, row)
    return keys ? gatewayFrom(deps, keys, row) : none
  }
  return {
    name: 'moyasar',
    async forAccount(orgId, accountRef) {
      if (!accountRef) return none
      return usable(await asSystem(deps, orgId, (tx) => repo.findCardAccount(tx, orgId, accountRef)))
    },
    async allAccounts(orgId) {
      const rows = await asSystem(deps, orgId, (tx) => repo.listCardAccounts(tx, orgId))
      return rows.map(usable).filter((gateway) => gateway !== none)
    },
    async forBranch(orgId, branchId) {
      const { row, vatNumber } = await asSystem(deps, orgId, async (tx) => {
        const accountId = (await repo.findBranchLink(tx, orgId, branchId))?.cardAccountId
        return {
          row: accountId ? await repo.findCardAccount(tx, orgId, accountId) : undefined,
          vatNumber: await repo.vatNumberOf(tx, orgId),
        }
      })
      if (!row || blockersFor(deps, row, vatNumber).length > 0) throw new PaymentsUnavailable()
      return {
        ...gatewayFrom(deps, openKeys(deps, row) as MoyasarKeys, row),
        /* Link, then account: the order every writer takes them in. */
        async assertStillOffered(tx: Tx) {
          const link = await repo.findBranchLink(tx, orgId, branchId, 'share')
          const now = await repo.findCardAccount(tx, orgId, row.id, 'share')
          const vat = await repo.vatNumberOf(tx, orgId)
          if (
            link?.cardAccountId !== row.id ||
            now?.credentialsDigest !== row.credentialsDigest ||
            blockersFor(deps, now, vat).length > 0
          ) {
            throw new PaymentsUnavailable()
          }
        },
      }
    },
  }
}

/* --------------------------------------------------------------- the owner */

function view(
  deps: CardAccountDeps,
  row: repo.CardAccountRow,
  facts: { vatNumber: string | null; hasPayments: boolean; canManage: boolean; now: Date },
): CardAccountView {
  const blockers = blockersFor(deps, row, facts.vatNumber)
  const keys = openKeys(deps, row)
  const codeFresh = row.webhookCodeAt && facts.now.getTime() - row.webhookCodeAt.getTime() < WEBHOOK_CODE_TTL_MS
  return {
    id: row.id,
    name: row.name,
    enabled: row.paymentsEnabled,
    closed: row.closedAt !== null,
    ready: blockers.length === 0,
    testMode: deps.config.PAYMENT_GATEWAY === 'mock' ? true : keys ? testKey(keys.secretKey) : null,
    blockers: blockers.map((code) => ({ code, message: BLOCKERS[code] })),
    webhookPath: webhookPathFor(row.orgId, row.id),
    verificationCode: facts.canManage && codeFresh ? row.webhookCode : null,
    webhookReceivedAt: row.webhookReceivedAt?.toISOString() ?? null,
    keysUpdatedAt: row.credentialsUpdatedAt?.toISOString() ?? null,
    lastCheck:
      row.healthOk !== null && row.healthCheckedAt
        ? {
            ok: row.healthOk,
            checkedAt: row.healthCheckedAt.toISOString(),
            detail: { en: row.healthDetail ?? '', ar: row.healthDetailAr ?? '' },
          }
        : null,
    hasPayments: facts.hasPayments,
  }
}

/** Every account of the workshop and what each branch is linked to. */
export async function cardAccountsSetup(
  deps: CardAccountDeps,
  tx: Tx,
  principal: Principal,
  now = new Date(),
): Promise<CardAccountsSetup> {
  const { orgId } = principal
  const canManage = mayManageCardAccount(principal)
  const vatNumber = await repo.vatNumberOf(tx, orgId)
  const paid = await repo.accountsWithPayments(tx, orgId)
  const accounts = (await repo.listCardAccounts(tx, orgId)).map((row) =>
    view(deps, row, { vatNumber, hasPayments: paid.has(row.id), canManage, now }),
  )
  const ready = new Set(accounts.filter((account) => account.ready).map((account) => account.id))
  const mock = deps.config.PAYMENT_GATEWAY === 'mock'
  /* Someone held to one branch cannot read the other branches' links, so those
   * are left out rather than shown as having no account. */
  const branches = (await repo.listBranches(tx, orgId)).filter(
    (branch) => principal.scope !== 'branch' || branch.id === principal.branchId,
  )
  return {
    canManage,
    mock,
    accounts,
    branches: branches.map((branch) => ({
      ...branch,
      takesCards: mock || (branch.accountId !== null && ready.has(branch.accountId)),
    })),
  }
}

/** The one line the Integration Center shows for all of a workshop's accounts:
 *  the best checked of the open ones. */
export async function cardGatewayRecord(tx: Tx, orgId: string): Promise<IntegrationRecord | null> {
  const open = (await repo.listCardAccounts(tx, orgId)).filter((row) => !row.closedAt && row.credentialsSealed)
  const rank = (row: repo.CardAccountRow) => (row.healthOk ? (row.healthMode === 'live' ? 2 : 1) : 0)
  const [best] = open.sort((a, b) => rank(b) - rank(a))
  if (!best) return null
  return {
    id: best.id,
    providerKey: 'card_gateway',
    status: 'not_connected',
    credentialsDigest: best.credentialsDigest,
    credentialsUpdatedAt: best.credentialsUpdatedAt,
    credentialKeys: [SECRET, PUBLISHABLE, WEBHOOK],
    healthOk: best.healthOk,
    healthMode: best.healthMode,
    healthCheckedAt: best.healthCheckedAt,
    healthDetail: best.healthDetail,
    healthDetailAr: best.healthDetailAr,
    syncEnabled: false,
    lastSyncAt: null,
    lastSyncOutcome: null,
  }
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

/** Refuses a key set before anything is stored or asked. */
function acceptableKeys(deps: CardAccountDeps, input: CardAccountKeys): { keys: MoyasarKeys; sealed: SealedKeys } {
  const keys = keysFrom(input)
  const problem = keyProblem(keys, deps.appEnv)
  if (problem) throw ruleViolated(problem.en, problem.field, { en: problem.en, ar: problem.ar })
  const box = deps.sealer()
  if (!box) throw externalDependencyUnavailable(NO_SEALING_KEY.en, NO_SEALING_KEY)
  const values = { [SECRET]: keys.secretKey, [PUBLISHABLE]: keys.publishableKey, [WEBHOOK]: keys.webhookSecret }
  return {
    keys,
    sealed: {
      credentialsSealed: box.seal(JSON.stringify(values)),
      credentialsDigest: credentialsDigestOf(values),
      credentialsUpdatedAt: new Date(),
      secretDigest: sha256(keys.secretKey),
    },
  }
}
type SealedKeys = Pick<
  repo.CardAccountInsert,
  'credentialsSealed' | 'credentialsDigest' | 'credentialsUpdatedAt' | 'secretDigest'
>

/** What a check, a code or a switch said about keys that are being replaced. */
const FORGET_CHECK = {
  checkedDigest: null,
  healthOk: null,
  healthMode: null,
  healthCheckedAt: null,
  healthDetail: null,
  healthDetailAr: null,
  webhookCode: null,
  webhookCodeAt: null,
} satisfies Partial<repo.CardAccountInsert>

/** Which of the workshop's accounts a secret key opens, asked of Moyasar with
 *  no lock held: the one whose stored key it is, or whose payment it can read.
 *  Null when it opens none of them. A key Moyasar will not answer for is
 *  refused; a "not found" is another account. */
async function accountOpenedBy(deps: CardAccountDeps, orgId: string, keys: MoyasarKeys): Promise<string | null> {
  const { rows, probes } = await asSystem(deps, orgId, async (tx) => ({
    rows: await repo.listCardAccounts(tx, orgId),
    probes: await repo.paymentsToProbe(tx, orgId),
  }))
  const same = rows.find((row) => openKeys(deps, row)?.secretKey === keys.secretKey)
  if (same) return same.id
  if (deps.config.PAYMENT_GATEWAY !== 'moyasar') return null
  const gateway = gatewayFrom(deps, keys)
  for (const probe of probes) {
    try {
      await gateway.fetchCheckout(probe.mode as CheckoutMode, probe.providerRef)
      return probe.accountRef
    } catch (error) {
      if (error instanceof ProviderFailure && error.upstreamStatus === 404) continue
      throw conflict(UNVERIFIED.en, UNVERIFIED)
    }
  }
  return null
}

const violated = (error: unknown): string | undefined => {
  const cause = error as { constraint_name?: string; cause?: { constraint_name?: string } }
  return cause.constraint_name ?? cause.cause?.constraint_name
}

/** The two unique indexes behind the friendly checks, for a race past them. */
async function named<T>(write: Promise<T>): Promise<T> {
  try {
    return await write
  } catch (error) {
    if (violated(error) === 'card_accounts_org_name_idx') throw conflict(NAME_TAKEN.en, NAME_TAKEN)
    if (violated(error) === 'card_accounts_org_secret_idx') throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
    throw error
  }
}

const CARD_ACCOUNT = 'card_account'

/** What the log keeps of an account: no key, sealed or not. */
const forLog = (row: repo.CardAccountRow) => ({
  name: row.name,
  enabled: row.paymentsEnabled,
  closed: row.closedAt !== null,
  keysUpdatedAt: row.credentialsUpdatedAt?.toISOString() ?? null,
})

/** Every change: the owner's authority, one transaction, one log entry, and
 *  the whole setup as the answer. */
async function change(
  deps: CardAccountDeps,
  principal: Principal,
  meta: RequestMeta,
  act: (tx: Tx, log: (entry: LogEntry) => Promise<void>) => Promise<void>,
): Promise<CardAccountsSetup> {
  assertWorkshopOwner(principal)
  return withTenant(deps.db, principal, async (tx) => {
    await act(tx, (entry) => writeAudit(tx, { actor: principal, entity: CARD_ACCOUNT, ...entry, ...meta }).then(() => {}))
    return cardAccountsSetup(deps, tx, principal)
  })
}
type LogEntry = Pick<Parameters<typeof writeAudit>[1], 'action' | 'entityId' | 'before' | 'after' | 'reason'>

async function lockedAccount(tx: Tx, orgId: string, id: string): Promise<repo.CardAccountRow> {
  const row = await repo.findCardAccount(tx, orgId, id, 'update')
  if (!row) throw notFound('Card account')
  return row
}

const patchAccount = async (tx: Tx, row: repo.CardAccountRow, principal: Principal, patch: Partial<repo.CardAccountInsert>) =>
  (await repo.updateCardAccount(tx, row.orgId, row.id, { ...patch, updatedBy: principal.userId, updatedAt: new Date() })) ?? row

/** Adds an account, off, unchecked and linked to no branch. */
export async function addCardAccount(
  deps: CardAccountDeps,
  principal: Principal,
  input: { name: string; keys: CardAccountKeys },
  meta: RequestMeta,
): Promise<CardAccountsSetup> {
  assertWorkshopOwner(principal)
  const { orgId, userId } = principal
  const { keys, sealed } = acceptableKeys(deps, input.keys)
  const opened = await accountOpenedBy(deps, orgId, keys)
  return change(deps, principal, meta, async (tx, log) => {
    if (opened) {
      const message = alreadyStored((await repo.findCardAccount(tx, orgId, opened))?.name ?? 'Moyasar')
      throw conflict(message.en, message)
    }
    const row = await named(
      repo.insertCardAccount(tx, { id: ulid(), orgId, branchId: null, name: input.name, ...sealed, createdBy: userId, updatedBy: userId }),
    )
    if (!row) throw notFound('Card account')
    await log({ action: 'create', entityId: row.id, after: forLog(row) })
  })
}

export function renameCardAccount(deps: CardAccountDeps, principal: Principal, id: string, name: string, meta: RequestMeta) {
  return change(deps, principal, meta, async (tx, log) => {
    const row = await lockedAccount(tx, principal.orgId, id)
    const after = await named(patchAccount(tx, row, principal, { name }))
    await log({ action: 'update', entityId: id, before: forLog(row), after: forLog(after) })
  })
}

/** Replaces an account's keys. Once it has taken money they must open the same
 *  Moyasar account; before that a different one is allowed, switched off. */
export async function replaceCardAccountKeys(
  deps: CardAccountDeps,
  principal: Principal,
  id: string,
  input: CardAccountKeys,
  meta: RequestMeta,
  now = new Date(),
): Promise<CardAccountsSetup> {
  assertWorkshopOwner(principal)
  const { orgId } = principal
  const seen = await asSystem(deps, orgId, (tx) => repo.findCardAccount(tx, orgId, id))
  if (!seen) throw notFound('Card account')
  const { keys, sealed } = acceptableKeys(deps, input)
  const opened = await accountOpenedBy(deps, orgId, keys)
  return change(deps, principal, meta, async (tx, log) => {
    const row = await lockedAccount(tx, orgId, id)
    if (row.credentialsDigest !== seen.credentialsDigest) throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
    if (opened && opened !== id) {
      const message = alreadyStored((await repo.findCardAccount(tx, orgId, opened))?.name ?? 'Moyasar')
      throw conflict(message.en, message)
    }
    if (!opened && (await repo.mustKeepAccount(tx, orgId, id, new Date(now.getTime() - UNCONFIRMED_CHARGE_MS)))) {
      throw conflict(OTHER_ACCOUNT.en, OTHER_ACCOUNT)
    }
    const after = await named(
      patchAccount(tx, row, principal, {
        ...sealed,
        ...FORGET_CHECK,
        ...(opened ? {} : { paymentsEnabled: false, webhookReceivedAt: null }),
      }),
    )
    await log({ action: 'update', entityId: id, before: forLog(row), after: forLog(after), reason: 'keys replaced' })
  })
}

export function setCardAccountEnabled(
  deps: CardAccountDeps,
  principal: Principal,
  id: string,
  enabled: boolean,
  meta: RequestMeta,
) {
  return change(deps, principal, meta, async (tx, log) => {
    const row = await lockedAccount(tx, principal.orgId, id)
    if (enabled) {
      const vatNumber = await repo.vatNumberOf(tx, principal.orgId)
      const [blocked] = blockersFor(deps, row, vatNumber).filter((code) => code !== 'switched_off')
      if (blocked) throw ruleViolated(BLOCKERS[blocked].en, 'enabled', BLOCKERS[blocked])
    }
    const after = await patchAccount(tx, row, principal, { paymentsEnabled: enabled })
    await log({ action: 'update', entityId: id, before: forLog(row), after: forLog(after) })
  })
}

/** Closed: no new payment, keys kept. Opened again: off, until turned on. */
export function setCardAccountClosed(
  deps: CardAccountDeps,
  principal: Principal,
  id: string,
  closed: boolean,
  meta: RequestMeta,
) {
  return change(deps, principal, meta, async (tx, log) => {
    const row = await lockedAccount(tx, principal.orgId, id)
    if ((row.closedAt !== null) === closed) return
    const after = await patchAccount(tx, row, principal, {
      paymentsEnabled: false,
      closedAt: closed ? new Date() : null,
      closedBy: closed ? principal.userId : null,
    })
    await log({ action: 'update', entityId: id, before: forLog(row), after: forLog(after) })
  })
}

/** Removes an account that never took a payment, and its keys with it. */
export function removeCardAccount(deps: CardAccountDeps, principal: Principal, id: string, meta: RequestMeta) {
  return change(deps, principal, meta, async (tx, log) => {
    const { orgId, userId } = principal
    const unlinked = await repo.unlinkAccount(tx, orgId, id, userId)
    const row = await lockedAccount(tx, orgId, id)
    /* A link written while this waited for the account. It is refused, not
     * cleared: links are locked before accounts. */
    if (await repo.isLinked(tx, orgId, id)) throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
    if ((await repo.accountsWithPayments(tx, orgId)).has(id)) throw conflict(HAS_PAYMENTS.en, HAS_PAYMENTS)
    await patchAccount(tx, row, principal, {
      ...FORGET_CHECK,
      paymentsEnabled: false,
      credentialsSealed: null,
      credentialsDigest: null,
      secretDigest: null,
      deletedAt: new Date(),
    })
    await log({ action: 'delete', entityId: id, before: { ...forLog(row), branches: unlinked } })
  })
}

/** Links a branch to an account, or to none. Payments already opened stay on
 *  the account they were opened with. */
export function linkBranch(
  deps: CardAccountDeps,
  principal: Principal,
  branchId: string,
  accountId: string | null,
  meta: RequestMeta,
) {
  return change(deps, principal, meta, async (tx, log) => {
    const { orgId, userId } = principal
    const branch = await repo.findBranch(tx, orgId, branchId)
    if (!branch) throw notFound('Branch')
    const before = await repo.findBranchLink(tx, orgId, branchId, 'update')
    await repo.saveBranchLink(tx, { id: ulid(), orgId, branchId, cardAccountId: null, userId })
    if (accountId) {
      const account = await repo.findCardAccount(tx, orgId, accountId, 'share')
      if (!account) throw notFound('Card account')
      if (account.closedAt) throw ruleViolated(IS_CLOSED.en, 'accountId', IS_CLOSED)
      await repo.saveBranchLink(tx, { id: ulid(), orgId, branchId, cardAccountId: accountId, userId })
    }
    await log({
      action: 'update',
      entityId: branchId,
      before: { branch: branch.name, accountId: before?.cardAccountId ?? null },
      after: { branch: branch.name, accountId },
      reason: 'branch linked to a card account',
    })
  })
}

/* ---------------------------------------------------------- the connection */

interface CardCheck {
  ok: boolean
  mode: 'sandbox' | 'live' | null
  detail: LocalizedMessage
}

/** Checks one account's keys. Moyasar is asked with no transaction open, so a
 *  slow answer holds up nothing else, and the verdict is recorded only when
 *  the keys are still the ones it was given on. */
export async function checkCardAccount(
  deps: CardAccountDeps,
  principal: Principal,
  id: string,
  meta: RequestMeta,
): Promise<CardAccountsSetup> {
  assertWorkshopOwner(principal)
  const seen = await asSystem(deps, principal.orgId, (tx) => repo.findCardAccount(tx, principal.orgId, id))
  if (!seen) throw notFound('Card account')
  const result = await checkKeys(deps, seen)
  return change(deps, principal, meta, async (tx, log) => {
    const row = await lockedAccount(tx, principal.orgId, id)
    if (row.credentialsDigest !== seen.credentialsDigest) throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
    await patchAccount(tx, row, principal, {
      healthOk: result.ok,
      healthMode: result.mode,
      healthCheckedAt: new Date(),
      healthDetail: result.detail.en,
      healthDetailAr: result.detail.ar,
      checkedDigest: result.ok ? seen.credentialsDigest : null,
    })
    await log({ action: 'command', entityId: id, after: { name: row.name, check: result.ok ? 'passed' : 'failed', mode: result.mode } })
  })
}

const failed = (detail: LocalizedMessage): CardCheck => ({ ok: false, mode: null, detail: { en: detail.en, ar: detail.ar } })

async function checkKeys(deps: CardAccountDeps, row: repo.CardAccountRow): Promise<CardCheck> {
  const mode = deps.config.PAYMENT_GATEWAY
  if (mode !== 'mock' && mode !== 'moyasar') return failed(BLOCKERS.deployment_off)
  const keys = openKeys(deps, row)
  if (!keys) return failed(BLOCKERS.keys_missing)
  if (mode === 'mock') {
    return {
      ok: true,
      mode: 'sandbox',
      detail: {
        en: 'Sandbox gateway: a checkout is marked paid on confirm and flagged as a mock. No card is charged and no money moves. Nothing was sent to Moyasar.',
        ar: 'بوابة اختبارية: تُعتبر عملية الدفع مكتملة عند التأكيد وتُوسم كعملية وهمية. لا تُخصم أي بطاقة ولا تنتقل أي أموال. لم يُرسل شيء إلى «ميسر».',
      },
    }
  }
  const problem = keyProblem(keys, deps.appEnv)
  if (problem) return failed(problem)
  try {
    await pingMoyasar(keys.secretKey, deps.config.MOYASAR_API_BASE, deps.fetchImpl)
  } catch (error) {
    if (!(error instanceof ProviderFailure)) throw error
    return failed({
      en: 'Moyasar did not accept the secret key, or could not be reached. Check the key, and that this server’s address is in the account’s Allowed IPs.',
      ar: 'لم تقبل «ميسر» المفتاح السري أو تعذر الوصول إليها. تحقق من المفتاح ومن أن عنوان هذا الخادم ضمن عناوين IP المسموح بها في الحساب.',
    })
  }
  const test = testKey(keys.secretKey)
  return {
    ok: true,
    mode: test ? 'sandbox' : 'live',
    detail: test
      ? {
          en: 'Moyasar accepted the test secret key. No card can be charged. The publishable key and the webhook secret are proven only by a real payment.',
          ar: 'قبلت «ميسر» المفتاح السري التجريبي. لا يمكن خصم أي بطاقة. لا يثبت المفتاح العام وسر الإشعارات إلا بعملية دفع حقيقية.',
        }
      : {
          en: 'Moyasar accepted the live secret key. The publishable key and the webhook secret are proven only by a real payment.',
          ar: 'قبلت «ميسر» المفتاح السري الفعلي. لا يثبت المفتاح العام وسر الإشعارات إلا بعملية دفع حقيقية.',
        },
  }
}

/** A delivery that proved itself with this account's secret. */
export async function recordWebhook(
  db: Database,
  orgId: string,
  accountId: string,
  verificationCode: string | undefined,
  now = new Date(),
): Promise<void> {
  await withTenant(db, systemPrincipal(orgId, 'webhook'), (tx) =>
    repo.updateCardAccount(
      tx,
      orgId,
      accountId,
      verificationCode ? { webhookCode: verificationCode, webhookCodeAt: now } : { webhookReceivedAt: now },
    ),
  )
}
