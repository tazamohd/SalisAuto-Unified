/** Each workshop's own card-gateway account: whose keys a request uses, whether
 *  card payment is offered, and the rules for changing either. Queries are in
 *  `card-account.repository.ts`; the sealed set itself is written by the
 *  Integration Center (`integrations/center/service.ts`).
 *
 *  Card payment is offered only when all of these hold: the deployment's switch
 *  is `moyasar` with a return address, the workshop's three keys are stored and
 *  usable here, Moyasar accepted those keys, the workshop has a VAT number, and
 *  its owner turned it on. Losing any of them stops new checkouts only; money
 *  already taken is still read, reconciled and refunded with the stored keys. */
import { ulid } from 'ulid'
import type { CardPaymentBlockerCode, CardPaymentsSetup, LocalizedMessage } from '@salis/contract'
import type { Database } from '../../db/client'
import { systemPrincipal, withTenant, type Principal, type Tx } from '../../db/tenant'
import { conflict, forbidden, ruleViolated } from '../../http/errors'
import type { IntegrationConfig } from '../../integrations/config'
import { ProviderFailure, type FetchLike } from '../../integrations/http'
import type { IntegrationHealthResult } from '../../integrations/center/port'
import {
  CHECKOUT_PAGE_TTL_MS,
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

export const webhookPathFor = (orgId: string) => `/api/v1/webhooks/payments/moyasar/${orgId}`

const BLOCKERS: Record<CardPaymentBlockerCode, LocalizedMessage> = {
  deployment_off: {
    en: 'Card payment is switched off for this whole system.',
    ar: 'الدفع بالبطاقة متوقف في هذا النظام بأكمله.',
  },
  return_address_missing: {
    en: 'The system has no return address for payers yet. Your administrator has to set it.',
    ar: 'لا يوجد في النظام عنوان لعودة الدافع بعد. يجب على مسؤول النظام ضبطه.',
  },
  keys_missing: {
    en: 'The three Moyasar keys of this workshop are not stored.',
    ar: 'مفاتيح «ميسر» الثلاثة لهذه الورشة غير محفوظة.',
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
    en: 'The workshop owner has not turned card payment on.',
    ar: 'لم يُفعّل مالك الورشة الدفع بالبطاقة.',
  },
}

const CHANGE_REFUSED: LocalizedMessage = {
  en: 'Money is still in play on the current Moyasar account: a payment is open or waiting to be applied, a payment page opened in the last day can still be paid, a card charge of the last week was never confirmed, or a refund is unsettled. Keys of the same account can be replaced at any time. Settle those first before removing the keys or moving to another account. Nothing was changed.',
  ar: 'لا تزال هناك أموال مرتبطة بحساب «ميسر» الحالي: دفعة مفتوحة أو بانتظار التطبيق، أو صفحة دفع فُتحت خلال اليوم الأخير ولا يزال الدفع عبرها ممكنًا، أو عملية خصم من بطاقة خلال الأسبوع الأخير لم تتأكد نتيجتها، أو استرداد لم يُحسم. يمكن استبدال مفاتيح الحساب نفسه في أي وقت. احسم ذلك أولًا قبل إزالة المفاتيح أو الانتقال إلى حساب آخر. لم يتغير شيء.',
}
const UNVERIFIED: LocalizedMessage = {
  en: 'Moyasar did not accept the new secret key, or could not be reached, so it could not be confirmed to belong to the same account. Check that this server’s address is in the account’s Allowed IPs, then try again. Nothing was changed.',
  ar: 'لم تقبل «ميسر» المفتاح السري الجديد أو تعذر الوصول إليها، فلم يمكن التأكد من أنه للحساب نفسه. تأكد من أن عنوان هذا الخادم ضمن عناوين IP المسموح بها في الحساب ثم أعد المحاولة. لم يتغير شيء.',
}
const CHANGED_MEANWHILE: LocalizedMessage = {
  en: 'Card payment changed while this was being saved. Try again.',
  ar: 'تغيّر إعداد الدفع بالبطاقة أثناء الحفظ. أعد المحاولة.',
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
  throw forbidden(messages.en, messages)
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

/** The stored key set, opened. Null when there is none or it cannot be read.
 *  A set with no account reference did not come through the owner's own save, so
 *  it counts as missing until the owner enters it. */
function openKeys(deps: CardAccountDeps, row: repo.CardAccountRow | undefined): MoyasarKeys | null {
  const box = deps.sealer()
  if (!row?.credentialsSealed || !row.cardAccountRef || !box) return null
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
  const keys = openKeys(deps, row)
  if (!keys) found.push('keys_missing')
  else if (keyProblem(keys, deps.appEnv)) found.push('keys_unusable')
  else if (!row?.healthOk || row.cardCheckedDigest !== row.credentialsDigest) found.push('check_needed')
  if (!VAT_NUMBER.test((vatNumber ?? '').trim())) found.push('vat_missing')
  if (!row?.cardPaymentsEnabled) found.push('switched_off')
  return found
}

async function load(deps: CardAccountDeps, orgId: string) {
  return withTenant(deps.db, systemPrincipal(orgId, 'card-account'), async (tx) => ({
    row: await repo.findCardAccount(tx, orgId),
    vatNumber: await repo.vatNumberOf(tx, orgId),
  }))
}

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
    accountRef: row.cardAccountRef,
    async assertAccountUnchanged(tx: Tx) {
      const now = await repo.findCardAccount(tx, row.orgId, 'share')
      if (now?.credentialsDigest !== row.credentialsDigest || now?.cardAccountRef !== row.cardAccountRef) {
        throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
      }
    },
  }
}

/** The gateways of a deployment, one per workshop. */
export function workshopGateways(deps: CardAccountDeps): WorkshopGateways {
  const mode = deps.config.PAYMENT_GATEWAY
  const shared = mode === 'mock' ? mockGateway(deps.config.PAYMENT_CURRENCY) : unconfiguredGateway()
  if (mode !== 'moyasar') {
    return {
      name: shared.name,
      forWorkshop: async () => shared,
      forCheckout: async () => {
        shared.publicConfig()
        return shared
      },
    }
  }
  return {
    name: 'moyasar',
    async forWorkshop(orgId) {
      const { row } = await load(deps, orgId)
      const keys = openKeys(deps, row)
      return keys ? gatewayFrom(deps, keys, row) : shared
    },
    async forCheckout(orgId) {
      const { row, vatNumber } = await load(deps, orgId)
      const [blocked] = blockersFor(deps, row, vatNumber)
      if (blocked || !row) throw new PaymentsUnavailable()
      const keys = openKeys(deps, row) as MoyasarKeys
      return {
        ...gatewayFrom(deps, keys, row),
        async assertStillOffered(tx: Tx) {
          const now = await repo.findCardAccount(tx, orgId, 'share')
          const vat = await repo.vatNumberOf(tx, orgId)
          if (!now || now.credentialsDigest !== row.credentialsDigest || blockersFor(deps, now, vat).length > 0) {
            throw new PaymentsUnavailable()
          }
        },
      }
    },
  }
}

/* --------------------------------------------------------------- the owner */

export async function cardPaymentsSetup(
  deps: CardAccountDeps,
  tx: Tx,
  principal: Principal,
  now = new Date(),
): Promise<CardPaymentsSetup> {
  const row = await repo.findCardAccount(tx, principal.orgId)
  const vatNumber = await repo.vatNumberOf(tx, principal.orgId)
  const blockers = blockersFor(deps, row, vatNumber)
  const keys = openKeys(deps, row)
  const canManage = mayManageCardAccount(principal)
  const codeFresh = row?.webhookCodeAt && now.getTime() - row.webhookCodeAt.getTime() < WEBHOOK_CODE_TTL_MS
  return {
    canManage,
    mock: deps.config.PAYMENT_GATEWAY === 'mock',
    enabled: row?.cardPaymentsEnabled ?? false,
    offered: blockers.length === 0,
    testMode: deps.config.PAYMENT_GATEWAY === 'mock' ? true : keys ? testKey(keys.secretKey) : null,
    blockers: blockers.map((code) => ({ code, message: BLOCKERS[code] })),
    webhookPath: webhookPathFor(principal.orgId),
    verificationCode: canManage && codeFresh ? row.webhookCode : null,
    webhookReceivedAt: row?.webhookReceivedAt?.toISOString() ?? null,
  }
}

/** Refuses a key set before anything is stored. */
export function assertKeysAcceptable(deps: CardAccountDeps, values: Record<string, string>): Record<string, string> {
  const keys = keysFrom(values)
  const problem = keyProblem(keys, deps.appEnv)
  if (problem) throw ruleViolated(problem.en, problem.field, { en: problem.en, ar: problem.ar })
  return { [SECRET]: keys.secretKey, [PUBLISHABLE]: keys.publishableKey, [WEBHOOK]: keys.webhookSecret }
}

export interface KeyVerdict {
  /** What the row held when the new keys were tried. */
  seenRef: string | null
  seenDigest: string | null
  /** The account the new keys were shown to reach, if any. */
  verifiedRef: string | null
  hadHistory: boolean
}

/** Which account the new keys reach, asked of Moyasar before any lock is taken:
 *  an unchanged secret key, or one that can read an earlier payment. A key that
 *  cannot be checked is refused; a "not found" is another account. */
export async function probeAccount(
  deps: CardAccountDeps,
  principal: Principal,
  values: Record<string, string>,
): Promise<KeyVerdict> {
  const { row, probes } = await withTenant(deps.db, principal, async (tx) => ({
    row: await repo.findCardAccount(tx, principal.orgId),
    probes: await repo.paymentsToProbe(tx, principal.orgId),
  }))
  const verdict: KeyVerdict = {
    seenRef: row?.cardAccountRef ?? null,
    seenDigest: row?.credentialsDigest ?? null,
    verifiedRef: null,
    hadHistory: probes.length > 0,
  }
  const next = keysFrom(values)
  if (openKeys(deps, row)?.secretKey === next.secretKey) return { ...verdict, verifiedRef: verdict.seenRef }
  if (deps.config.PAYMENT_GATEWAY !== 'moyasar') return verdict
  const gateway = gatewayFrom(deps, next)
  for (const probe of probes) {
    try {
      await gateway.fetchCheckout(probe.mode as CheckoutMode, probe.providerRef)
      return { ...verdict, verifiedRef: probe.accountRef }
    } catch (error) {
      if (error instanceof ProviderFailure && error.upstreamStatus === 404) continue
      throw conflict(UNVERIFIED.en, UNVERIFIED)
    }
  }
  return verdict
}

/** Under the row lock: refuses a move to another account while money is in play,
 *  and says which account the keys being saved belong to. */
export async function lockForKeyChange(
  tx: Tx,
  principal: Principal,
  verdict: KeyVerdict,
  now = new Date(),
): Promise<{ accountRef: string; moved: boolean }> {
  const row = await repo.findCardAccount(tx, principal.orgId, 'update')
  const current = row?.cardAccountRef ?? null
  if (current !== verdict.seenRef || (row?.credentialsDigest ?? null) !== verdict.seenDigest) {
    throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
  }
  if (current && verdict.verifiedRef === current) return { accountRef: current, moved: false }
  if (current && (await hasMoneyInPlay(tx, principal.orgId, current, now))) throw conflict(CHANGE_REFUSED.en, CHANGE_REFUSED)
  return { accountRef: verdict.verifiedRef ?? ulid(), moved: true }
}

const hasMoneyInPlay = (tx: Tx, orgId: string, accountRef: string, now: Date) =>
  repo.hasMoneyInPlay(tx, orgId, accountRef, {
    pagePayable: new Date(now.getTime() - CHECKOUT_PAGE_TTL_MS),
    chargeUnconfirmed: new Date(now.getTime() - UNCONFIRMED_CHARGE_MS),
  })

/** After the sealed set was written. A move to another account also turns card
 *  payment off: the owner turns it on for the account they can see. */
export async function recordKeyChange(tx: Tx, orgId: string, change: { accountRef: string; moved: boolean }) {
  await repo.updateCardAccount(tx, orgId, {
    cardAccountRef: change.accountRef,
    cardCheckedDigest: null,
    webhookCode: null,
    webhookCodeAt: null,
    ...(change.moved ? { cardPaymentsEnabled: false, webhookReceivedAt: null } : {}),
  })
}

/** Under the row lock: removing the keys is refused while money is in play. */
export async function lockForKeyRemoval(tx: Tx, principal: Principal, now = new Date()): Promise<void> {
  const current = (await repo.findCardAccount(tx, principal.orgId, 'update'))?.cardAccountRef
  if (current && (await hasMoneyInPlay(tx, principal.orgId, current, now))) throw conflict(CHANGE_REFUSED.en, CHANGE_REFUSED)
}

/** The account reference stays, so the same keys entered again are recognised. */
export async function recordKeyRemoval(tx: Tx, orgId: string): Promise<void> {
  await repo.updateCardAccount(tx, orgId, {
    cardPaymentsEnabled: false,
    cardCheckedDigest: null,
    webhookCode: null,
    webhookCodeAt: null,
    webhookReceivedAt: null,
  })
}

export async function setCardPayments(
  deps: CardAccountDeps,
  tx: Tx,
  principal: Principal,
  enabled: boolean,
): Promise<CardPaymentsSetup> {
  const row = await repo.findCardAccount(tx, principal.orgId, 'update')
  if (enabled) {
    const vatNumber = await repo.vatNumberOf(tx, principal.orgId)
    const [blocked] = blockersFor(deps, row, vatNumber).filter((code) => code !== 'switched_off')
    if (blocked) throw ruleViolated(BLOCKERS[blocked].en, 'enabled', BLOCKERS[blocked])
  }
  if (row) await repo.updateCardAccount(tx, principal.orgId, { cardPaymentsEnabled: enabled, updatedBy: principal.userId })
  return cardPaymentsSetup(deps, tx, principal)
}

/* ---------------------------------------------------------- the connection */

export interface CardCheck {
  result: IntegrationHealthResult
  /** Set only when Moyasar itself accepted the key set with this digest. */
  checkedDigest: string | null
}

/** A check, and the key set it was made on. */
export interface CardCheckRun extends CardCheck {
  seenDigest: string | null
}

const failed = (detail: LocalizedMessage, missing: readonly string[] = []): CardCheck => ({
  result: { ok: false, mode: null, missingCredentialKeys: missing, detail: { en: detail.en, ar: detail.ar } },
  checkedDigest: null,
})

/** The connection check of one workshop's keys. Moyasar is asked with no
 *  transaction open, so a slow answer holds up nothing else; the verdict is
 *  recorded only after `lockForCheck`. */
export async function checkCardAccount(deps: CardAccountDeps, orgId: string): Promise<CardCheckRun> {
  const { row } = await load(deps, orgId)
  return { ...(await checkKeys(deps, row)), seenDigest: row?.credentialsDigest ?? null }
}

/** Under the row lock: refuses a verdict on keys that have changed since. */
export async function lockForCheck(tx: Tx, orgId: string, check: CardCheckRun): Promise<void> {
  const row = await repo.findCardAccount(tx, orgId, 'update')
  if ((row?.credentialsDigest ?? null) !== check.seenDigest) throw conflict(CHANGED_MEANWHILE.en, CHANGED_MEANWHILE)
}

async function checkKeys(deps: CardAccountDeps, row: repo.CardAccountRow | undefined): Promise<CardCheck> {
  const mode = deps.config.PAYMENT_GATEWAY
  if (mode !== 'mock' && mode !== 'moyasar') return failed(BLOCKERS.deployment_off, ['PAYMENT_GATEWAY'])
  const keys = openKeys(deps, row)
  if (!keys) return failed(BLOCKERS.keys_missing, [SECRET, PUBLISHABLE, WEBHOOK])
  if (mode === 'mock') {
    return {
      result: {
        ok: true,
        mode: 'sandbox',
        missingCredentialKeys: [],
        detail: {
          en: 'Sandbox gateway: a checkout is marked paid on confirm and flagged as a mock. No card is charged and no money moves. Nothing was sent to Moyasar.',
          ar: 'بوابة اختبارية: تُعتبر عملية الدفع مكتملة عند التأكيد وتُوسم كعملية وهمية. لا تُخصم أي بطاقة ولا تنتقل أي أموال. لم يُرسل شيء إلى «ميسر».',
        },
      },
      checkedDigest: null,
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
    result: {
      ok: true,
      mode: test ? 'sandbox' : 'live',
      missingCredentialKeys: [],
      detail: test
        ? {
            en: 'Moyasar accepted the test secret key. No card can be charged. The publishable key and the webhook secret are proven only by a real payment.',
            ar: 'قبلت «ميسر» المفتاح السري التجريبي. لا يمكن خصم أي بطاقة. لا يثبت المفتاح العام وسر الإشعارات إلا بعملية دفع حقيقية.',
          }
        : {
            en: 'Moyasar accepted the live secret key. The publishable key and the webhook secret are proven only by a real payment.',
            ar: 'قبلت «ميسر» المفتاح السري الفعلي. لا يثبت المفتاح العام وسر الإشعارات إلا بعملية دفع حقيقية.',
          },
    },
    checkedDigest: row?.credentialsDigest ?? null,
  }
}

export async function recordCardCheck(tx: Tx, orgId: string, checkedDigest: string | null): Promise<void> {
  await repo.updateCardAccount(tx, orgId, { cardCheckedDigest: checkedDigest })
}

/** A delivery that proved itself with this workshop's secret. */
export async function recordWebhook(
  db: Database,
  orgId: string,
  verificationCode: string | undefined,
  now = new Date(),
): Promise<void> {
  await withTenant(db, systemPrincipal(orgId, 'webhook'), (tx) =>
    repo.updateCardAccount(
      tx,
      orgId,
      verificationCode ? { webhookCode: verificationCode, webhookCodeAt: now } : { webhookReceivedAt: now },
    ),
  )
}
