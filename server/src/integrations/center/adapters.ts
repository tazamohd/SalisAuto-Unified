/** The reference adapters (V5-03; the OBD bridge joined with MVP-16 §5.1).
 *
 *  ZATCA e-invoicing, the card gateway, the SMS/WhatsApp provider and the OBD
 *  scan-tool bridge are the integrations this build can actually talk to, so
 *  they are the ones the Center reports on honestly — and the shape every
 *  later adapter copies.
 *
 *  **Nothing here changes how any of them behaves.** Each adapter reads state
 *  those modules already compute: `IntegrationConfig`'s `zatcaConfigured` /
 *  `paymentsConfigured` / `obdConfigured` and `missing` lists
 *  (`integrations/config.ts`), the gateway's and transport's own `configured`
 *  and `name` (`integrations/payments.ts`, `integrations/messaging.ts`), and
 *  for ZATCA the organization's own EGS-unit row (`zatca/service.ts`
 *  `activeUnit`). No request is routed through this file, no credential is
 *  re-read from a new place, and the existing ZATCA and payment tests are
 *  untouched by it.
 *
 *  **Mode is read from configuration, never assumed.** A mock transport
 *  reports `sandbox`; ZATCA's `sandbox`, `simulation` and `mock` modes report
 *  `sandbox`; only `production` with complete credentials reports `live`. The
 *  mock transports exist already and are how the test suite runs — the
 *  Center labels them rather than hiding them, which is the whole point of
 *  having a `sandbox` status at all.
 */
import { and, eq } from 'drizzle-orm'
import { zatcaEgsUnits } from '../../db/schema'
import type { Tx } from '../../db/tenant'
import type { IntegrationConfig } from '../config'
import type { MessagingTransport } from '../messaging'
import type { PaymentGateway } from '../payments'
import type { IntegrationAdapter, IntegrationHealthContext, IntegrationHealthResult } from './port'
import { missingCatalogCredentials } from '../tecdoc'

/** What every adapter here is handed. A transaction is included because the
 *  ZATCA adapter asks the organization's own onboarding state; the other two
 *  do not use it. */
export interface AdapterDeps {
  config: IntegrationConfig
  gateway: PaymentGateway
  messaging: MessagingTransport
  tx: Tx
}

/** Whether a Moyasar secret key announces itself as a test key.
 *
 *  Moyasar issues `sk_test_…` / `pk_test_…` for its test environment and
 *  `sk_live_…` / `pk_live_…` for production, and a test key cannot move money.
 *  A deployment holding one is in a **sandbox**, however complete the rest of
 *  its configuration is, and saying otherwise is exactly the false `live` this
 *  work exists to delete — the operator would be told the gateway accepts real
 *  payments when it cannot take one.
 *
 *  Only the `test` prefix is treated as decisive. An unrecognised prefix is
 *  the operator's own assertion that they configured a live gateway, and is
 *  taken at face value rather than quietly downgraded; this reads the key's
 *  announced environment, it does not validate the key. */
function isTestKey(secretKey: string, publishableKey: string): boolean {
  return /^(sk|pk)_test_/.test(secretKey.trim()) || /^(sk|pk)_test_/.test(publishableKey.trim())
}

/** The ZATCA mode → the mode a status may claim. `off` is not a mode: there
 *  is nothing to be in sandbox of. */
function zatcaMode(mode: IntegrationConfig['ZATCA_MODE']): 'sandbox' | 'live' | null {
  if (mode === 'off') return null
  return mode === 'production' ? 'live' : 'sandbox'
}

/** ZATCA e-invoicing (catalog key `zatca`, register row G-06).
 *
 *  Two things have to be true, and they are different things: the deployment
 *  must be configured for a Fatoora environment (`ZATCA_MODE`, the key-
 *  encryption key, a base URL), and *this organization* must have onboarded
 *  an EGS unit in it. A deployment configured for production where the
 *  workshop has not onboarded is `needs_credentials`, not `live` — the
 *  workshop cannot clear an invoice, and saying otherwise is the lie this
 *  task removes.
 *
 *  Onboarding is left exactly where it is (`routes/zatca.ts`, which mints and
 *  seals the unit's key material per organization). This adapter reads the
 *  row and writes nothing. */
export function zatcaAdapter(deps: AdapterDeps): IntegrationAdapter {
  return {
    key: 'zatca',
    supportsSync: false,
    async health(context: IntegrationHealthContext): Promise<IntegrationHealthResult> {
      const { config } = deps
      if (config.ZATCA_MODE === 'off') {
        return {
          ok: false,
          mode: null,
          missingCredentialKeys: ['ZATCA_MODE'],
          detail: {
            en: 'ZATCA e-invoicing is switched off in this deployment, so no invoice is signed or cleared.',
            ar: 'الفوترة الإلكترونية لزاتكا مُعطّلة في هذا النظام، فلا يتم توقيع أو إرسال أي فاتورة.',
          },
        }
      }
      if (!config.zatcaConfigured) {
        return {
          ok: false,
          mode: null,
          missingCredentialKeys: config.zatcaMissing,
          detail: {
            en: `ZATCA is selected but this deployment is missing ${config.zatcaMissing.join(', ')}, so signing refuses.`,
            ar: `تم اختيار زاتكا لكن هذا النظام تفتقده الإعدادات التالية: ${config.zatcaMissing.join(', ')}، لذلك يُرفض التوقيع.`,
          },
        }
      }
      /* Scoped to the asking organization explicitly, the way
       * `zatca/service.ts` `activeUnit(tx, orgId)` already does. RLS narrows
       * this for every staff scope, but **not** for `platform`: a
       * platform-scoped administrator reads every organization's rows, so a
       * predicate on `status` alone would pick an arbitrary other workshop's
       * unit and report this one as able to sign invoices it cannot sign. */
      const [unit] = await deps.tx
        .select({ id: zatcaEgsUnits.id, environment: zatcaEgsUnits.environment })
        .from(zatcaEgsUnits)
        .where(and(eq(zatcaEgsUnits.orgId, context.orgId), eq(zatcaEgsUnits.status, 'active')))
        .limit(1)
      if (!unit) {
        return {
          ok: false,
          mode: null,
          /* Not a missing environment key: the deployment is configured and
           * the workshop's own onboarding is what is outstanding. Named as
           * the act it is, so the screen can send someone to the right
           * place. */
          missingCredentialKeys: ['zatca_egs_onboarding'],
          detail: {
            en: 'This deployment is configured for ZATCA, but this workshop has not onboarded an e-invoicing unit yet, so nothing can be signed for it.',
            ar: 'هذا النظام مُهيّأ لزاتكا، لكن هذه الورشة لم تسجّل وحدة فوترة إلكترونية بعد، فلا يمكن توقيع أي شيء لها.',
          },
        }
      }
      const mode = zatcaMode(config.ZATCA_MODE)
      return {
        ok: true,
        mode,
        missingCredentialKeys: [],
        detail:
          mode === 'live'
            ? {
                en: `Onboarded and clearing invoices against ZATCA production (unit environment: ${unit.environment}).`,
                ar: `مسجّلة وتُرسل الفواتير إلى بيئة زاتكا الإنتاجية (بيئة الوحدة: ${unit.environment}).`,
              }
            : {
                en: `Onboarded against the ZATCA ${config.ZATCA_MODE} environment. Invoices cleared here are test documents and carry no legal effect.`,
                ar: `مسجّلة في بيئة زاتكا (${config.ZATCA_MODE}). الفواتير المُرسلة هنا مستندات اختبارية وليس لها أثر قانوني.`,
              },
      }
    },
  }
}

/** The card payment gateway (catalog key `card_gateway`).
 *
 *  `paymentsStatus` already answers "is the gateway live" for the diagnostics
 *  surface; this says the same thing in the Center's vocabulary. The mock
 *  gateway is `sandbox` and labelled: it pays a checkout on confirm and
 *  charges no card, which is a sandbox exactly. */
export function cardGatewayAdapter(deps: AdapterDeps): IntegrationAdapter {
  return {
    key: 'card_gateway',
    supportsSync: false,
    async health(): Promise<IntegrationHealthResult> {
      const { config, gateway } = deps
      if (gateway.name === 'moyasar' && gateway.configured) {
        /* A test key is a sandbox, not a live gateway — see `isTestKey`. */
        if (isTestKey(config.MOYASAR_SECRET_KEY, config.MOYASAR_PUBLISHABLE_KEY)) {
          return {
            ok: true,
            mode: 'sandbox',
            missingCredentialKeys: [],
            detail: {
              en: 'Sandbox gateway: the Moyasar adapter is wired, but with test keys, so a checkout reaches Moyasar’s test environment and no card is charged.',
              ar: 'بوابة اختبارية: مهايئ «ميسر» موصول لكن بمفاتيح اختبارية، لذلك يصل الدفع إلى بيئة الاختبار ولا تُخصم أي بطاقة.',
            },
          }
        }
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: 'Live card gateway: hosted checkout and tokenised cards, webhooks verified, and every capture re-read from the provider before money is recorded.',
            ar: 'بوابة دفع فعلية: صفحة دفع مُستضافة وبطاقات مُرمّزة، مع التحقق من الإشعارات وإعادة قراءة كل عملية تحصيل من المزوّد قبل تسجيل المبلغ.',
          },
        }
      }
      if (gateway.name === 'mock') {
        return {
          ok: true,
          mode: 'sandbox',
          missingCredentialKeys: [],
          detail: {
            en: 'Sandbox gateway: a checkout is marked paid on confirm and flagged as a mock. No card is charged and no money moves.',
            ar: 'بوابة اختبارية: تُعتبر عملية الدفع مكتملة عند التأكيد وتُوسم كعملية وهمية. لا تُخصم أي بطاقة ولا تنتقل أي أموال.',
          },
        }
      }
      const missing = config.missing.payments
      return {
        ok: false,
        mode: null,
        missingCredentialKeys: missing.length > 0 ? missing : ['PAYMENT_GATEWAY'],
        detail:
          missing.length > 0
            ? {
                en: `A live gateway is selected but this deployment is missing ${missing.join(', ')}, so checkout refuses rather than taking a payment it cannot capture.`,
                ar: `تم اختيار بوابة فعلية لكن هذا النظام تفتقده الإعدادات التالية: ${missing.join(', ')}، لذلك يُرفض الدفع بدلًا من قبول مبلغ لا يمكن تحصيله.`,
              }
            : {
                en: 'No card gateway is configured in this deployment. Checkout and refunds refuse until one is.',
                ar: 'لا توجد بوابة دفع مُهيّأة في هذا النظام. يُرفض الدفع والاسترجاع حتى تُهيّأ واحدة.',
              },
      }
    },
  }
}

/** SMS and WhatsApp (catalog key `sms_whatsapp`).
 *
 *  One entry for both channels because they are one provider account here:
 *  WhatsApp rides on the SMS credentials plus its own, and with the WhatsApp
 *  half missing an SMS send still works. The detail says which channels are
 *  actually available rather than implying both. */
export function messagingAdapter(deps: AdapterDeps): IntegrationAdapter {
  return {
    key: 'sms_whatsapp',
    supportsSync: false,
    async health(): Promise<IntegrationHealthResult> {
      const { config, messaging } = deps
      if (messaging.name === 'unifonic' && messaging.configured) {
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: config.whatsappConfigured
            ? {
                en: 'Live messaging: SMS through the approved sender name, and WhatsApp through the pre-approved templates.',
                ar: 'مراسلة فعلية: رسائل نصية عبر اسم المُرسل المعتمد، وواتساب عبر القوالب المعتمدة مسبقًا.',
              }
            : {
                en: 'Live messaging: SMS through the approved sender name. WhatsApp is not configured, so a WhatsApp send refuses and SMS keeps working.',
                ar: 'مراسلة فعلية: رسائل نصية عبر اسم المُرسل المعتمد. واتساب غير مُهيّأ، لذلك يُرفض الإرسال عبر واتساب وتبقى الرسائل النصية تعمل.',
              },
        }
      }
      if (messaging.name === 'twilio' && messaging.configured) {
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: 'Live messaging through Twilio: plain SMS only. WhatsApp is not available on this provider, and there are no delivery reports yet, so a send stops at "sent".',
            ar: 'مراسلة فعلية عبر Twilio: رسائل نصية فقط. واتساب غير متاح عبر هذا المزوّد، ولا توجد تقارير تسليم بعد، فيتوقف الإرسال عند حالة «أُرسلت».',
          },
        }
      }
      if (messaging.name === 'msegat' && messaging.configured) {
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: 'Live messaging through Msegat: plain SMS from the sender name active on the account. WhatsApp is not available on this provider, and there are no delivery reports yet, so a send stops at "sent".',
            ar: 'مراسلة فعلية عبر مسجات: رسائل نصية فقط من اسم المُرسل المفعّل في الحساب. واتساب غير متاح عبر هذا المزوّد، ولا توجد تقارير تسليم بعد، فيتوقف الإرسال عند حالة «أُرسلت».',
          },
        }
      }
      if (messaging.name === 'smsgate' && messaging.configured) {
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: 'Test gateway: texts go out from a team Android phone\'s SIM through a self-hosted SMSGate server. It is not a provider — no approved sender name stands behind it. WhatsApp is not available, and a send stops at "sent".',
            ar: 'بوابة اختبار: تُرسل الرسائل النصية من شريحة هاتف Android خاص بالفريق عبر خادم SMSGate مستضاف ذاتيًا. ليست مزوّدًا — لا يقف خلفها اسم مُرسل معتمد. واتساب غير متاح، ويتوقف الإرسال عند حالة «أُرسلت».',
          },
        }
      }
      if (messaging.name === 'mock') {
        return {
          ok: true,
          mode: 'sandbox',
          missingCredentialKeys: [],
          detail: {
            en: 'Sandbox messaging: a send is recorded and flagged as a mock. No message reaches a phone.',
            ar: 'مراسلة اختبارية: يُسجّل الإرسال ويُوسم كعملية وهمية. لا تصل أي رسالة إلى هاتف.',
          },
        }
      }
      const missing = config.missing.messaging
      return {
        ok: false,
        mode: null,
        missingCredentialKeys: missing.length > 0 ? missing : ['MESSAGING_TRANSPORT'],
        detail:
          missing.length > 0
            ? {
                en: `A live provider is selected but this deployment is missing ${missing.join(', ')}, so a send refuses rather than reporting a message it never sent.`,
                ar: `تم اختيار مزوّد فعلي لكن هذا النظام تفتقده الإعدادات التالية: ${missing.join(', ')}، لذلك يُرفض الإرسال بدلًا من الإبلاغ عن رسالة لم تُرسل.`,
              }
            : {
                en: 'No messaging provider is configured in this deployment. Campaigns and one-time codes to a phone refuse until one is.',
                ar: 'لا يوجد مزوّد مراسلة مُهيّأ في هذا النظام. تُرفض الحملات ورموز التحقق إلى الهاتف حتى يُهيّأ واحد.',
              },
      }
    },
  }
}

/** The OBD scan-tool bridge (catalog key `obd_bridge`).
 *
 *  Deployment-scoped: the bridge is one on-prem service for the whole
 *  deployment and its credentials are environment variables. The live adapter
 *  is `integrations/obd.ts` `liveObdBridge` (MVP-16 §5.1); this reports what
 *  the transport decides and issues no command — a health check must never
 *  command a device, so a passing check proves the configuration, not that a
 *  scan tool answered. */
export function obdBridgeAdapter(deps: AdapterDeps): IntegrationAdapter {
  return {
    key: 'obd_bridge',
    supportsSync: false,
    async health(): Promise<IntegrationHealthResult> {
      const { config } = deps
      if (config.OBD_TRANSPORT === 'mock') {
        return {
          ok: true,
          mode: 'sandbox',
          missingCredentialKeys: [],
          detail: {
            en: 'Sandbox bridge: a re-scan echoes the codes already on record and every response is flagged as a mock. No device is commanded.',
            ar: 'جسر اختباري: إعادة الفحص تُعيد الرموز المسجلة مسبقًا وكل استجابة تُوسم كعملية وهمية. لا يُوجَّه أي أمر إلى جهاز.',
          },
        }
      }
      if (config.OBD_TRANSPORT === 'live' && config.obdConfigured) {
        return {
          ok: true,
          mode: 'live',
          missingCredentialKeys: [],
          detail: {
            en: 'Live bridge: device commands are posted to the on-prem bridge, and a reply that does not clearly say what the device read is refused rather than recorded.',
            ar: 'جسر فعلي: تُرسل أوامر الأجهزة إلى الجسر المحلي، وأي رد لا يوضّح ما قرأه الجهاز يُرفض بدلًا من تسجيله.',
          },
        }
      }
      const missing = ['OBD_BRIDGE_URL', 'OBD_BRIDGE_TOKEN'].filter((key) => !String(config[key as 'OBD_BRIDGE_URL' | 'OBD_BRIDGE_TOKEN']).trim())
      return {
        ok: false,
        mode: null,
        missingCredentialKeys: config.OBD_TRANSPORT === 'live' && missing.length > 0 ? missing : ['OBD_TRANSPORT'],
        detail:
          config.OBD_TRANSPORT === 'live' && missing.length > 0
            ? {
                en: `A bridge is selected but this deployment is missing ${missing.join(', ')}, so device commands refuse rather than reporting a scan that was never made.`,
                ar: `تم اختيار الجسر لكن هذا النظام تفتقده الإعدادات التالية: ${missing.join(', ')}، لذلك تُرفض أوامر الأجهزة بدلًا من الإبلاغ عن فحص لم يتم.`,
              }
            : {
                en: 'No OBD bridge is configured in this deployment. Device commands refuse until one is.',
                ar: 'لا يوجد جسر OBD مُهيّأ في هذا النظام. تُرفض أوامر الأجهزة حتى يُهيّأ واحد.',
              },
      }
    },
  }
}

/** The TecDoc parts catalogue (catalog key `tecdoc`, `docs/gov-access/tecdoc.md`).
 *
 *  The one **tenant-scoped** adapter, and the shape a later per-workshop
 *  provider copies. Two facts decide the answer, and both come from state
 *  that already exists: which credential field names this workshop's sealed
 *  set holds (`context.storedCredentialKeys` — names, never a value), and
 *  which transport the deployment selected (`TECDOC_TRANSPORT`).
 *
 *  It opens no socket. The mock transport is a `sandbox` and labelled as one:
 *  it answers every lookup with no article and `mock: true`. With the
 *  unconfigured transport the check **fails**, whatever the workshop saved,
 *  because no live adapter ships — a credential set on record for a provider
 *  nothing can call is `needs_credentials`, not `live`, and the detail says
 *  whose move it is. `integrationStatusFor` then keeps the row at
 *  `needs_credentials` until an adapter exists and a check passes. */
export function tecdocAdapter(deps: AdapterDeps): IntegrationAdapter {
  return {
    key: 'tecdoc',
    supportsSync: false,
    async health(context: IntegrationHealthContext): Promise<IntegrationHealthResult> {
      const missing = missingCatalogCredentials(context.storedCredentialKeys)
      if (missing.length > 0) {
        return {
          ok: false,
          mode: null,
          missingCredentialKeys: missing,
          detail: {
            en: `This workshop has not saved ${missing.join(', ')} for its TecAlliance subscription, so no catalogue lookup can be made for it.`,
            ar: `لم تحفظ هذه الورشة ${missing.join(', ')} لاشتراكها في TecAlliance، فلا يمكن إجراء أي بحث في الكتالوج لها.`,
          },
        }
      }
      if (deps.config.TECDOC_TRANSPORT === 'mock') {
        return {
          ok: true,
          mode: 'sandbox',
          missingCredentialKeys: [],
          detail: {
            en: 'Sandbox catalogue: credentials are on record and the mock transport answers every lookup with no article, flagged as a mock. No request reaches TecAlliance.',
            ar: 'كتالوج اختباري: بيانات الاعتماد محفوظة، ويجيب الناقل الوهمي على كل بحث بلا أي قطعة مع وسمه كعملية وهمية. لا يصل أي طلب إلى TecAlliance.',
          },
        }
      }
      return {
        ok: false,
        mode: null,
        missingCredentialKeys: [],
        detail: {
          en: 'Credentials are on record, but this deployment ships no live TecDoc adapter, so the catalogue cannot be reached. Nothing was sent to TecAlliance; see docs/gov-access/tecdoc.md for what is still needed.',
          ar: 'بيانات الاعتماد محفوظة، لكن هذا النظام لا يتضمن مهايئًا فعليًا لـ TecDoc، فلا يمكن الوصول إلى الكتالوج. لم يُرسل أي شيء إلى TecAlliance؛ انظر docs/gov-access/tecdoc.md لما لا يزال مطلوبًا.',
        },
      }
    },
  }
}

/** The adapters this build ships, by catalog key. Five — and the catalog
 *  lists thirty, which is why `hasAdapter` is on every row. */
export function shippedAdapters(deps: AdapterDeps): Map<string, IntegrationAdapter> {
  const list = [
    zatcaAdapter(deps),
    cardGatewayAdapter(deps),
    messagingAdapter(deps),
    obdBridgeAdapter(deps),
    tecdocAdapter(deps),
  ]
  return new Map(list.map((adapter) => [adapter.key, adapter]))
}
