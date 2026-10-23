# Store policies — SALIS AUTO spare-parts shop

**Arabic first.** Every term below has the Arabic line above the English one, and the Arabic is the
line that is read aloud before it is published.

Owner decisions of 2026-10-21, and only those, are marked **[decided]**. Everything marked
**[owner input]** is a term the owner still has to set; it is not published on the storefront, on the
site page or in a caption until it has a value. The table in §10 lists every open input in one place.

Store scope: public from the start, launch brands BMW and Toyota, launch city Riyadh, storefront on
Salla, catalogue built by hand (see `CATALOGUE.md`).

---

## 1. What the store is

**العربية.** متجر قطع الغيار لسلس أوتو: قطع أصلية لموديلات بي إم دبليو وتويوتا، تُطلب أونلاين وتُوصَّل
داخل الرياض. الاسم التجاري هنا يوضّح المركبة التي تركب عليها القطعة فقط، وهو لا يعني شراكة مع
المصنّع ولا وكالة معتمدة.

**English.** The SALIS AUTO spare-parts shop: parts for BMW and Toyota models, ordered online and
delivered inside Riyadh. The brand name identifies the vehicle a part fits, nothing more: it is not a
partnership with, or an agency for, the manufacturer.

## 2. Delivery

**العربية.** التوصيل داخل الرياض فقط عند الإطلاق. يتم تأكيد موعد التوصيل في صفحة الدفع قبل إتمام
الطلب. البطاريات متاحة في الرياض فقط عند الإطلاق.

**English.** Delivery inside Riyadh only at launch. The delivery slot is confirmed at checkout before
the order is placed. Batteries are available in Riyadh only at launch.

| Term | Term (AR) | Status |
|---|---|---|
| Launch city | مدينة الإطلاق | **[decided]** الرياض |
| Delivery slots and cut-off | مواعيد التوصيل وآخر وقت للطلب | **[owner input]** `[DELIVERY_SLOTS]` — shown at checkout |
| Delivery fee | رسوم التوصيل | **[owner input]** `[DELIVERY_FEE]` — shown at checkout |
| Same-day delivery | توصيل في نفس اليوم | **[owner input]** `[SAME_DAY]` |

## 3. Prices and VAT

**العربية.** السعر المعروض في المتجر شامل ضريبة القيمة المضافة، وهو السعر النهائي: لا تُضاف رسوم
بعد إتمام الطلب. سعر كل قطعة يملؤه المالك قبل نشرها.

**English.** The price shown in the store includes VAT, and it is the final price: nothing is added
after the order is placed. The price of each item is set by the owner before it is published.

| Term | Status |
|---|---|
| Displayed price includes VAT | **[decided]** — the tax adviser confirms the wording before the first listing |
| No fee added after checkout | **[decided]** |
| Per-item price | **[owner input]** — `price_sar` in `catalogue.csv`, empty until filled |
| Discounts and offers | **[owner input]** — no promotion is published without full, approved terms (`LEGAL_REVIEW_REQUIRED.md`) |

## 4. Payment

**العربية.** الدفع الإلكتروني عبر سلة باي في صفحة المتجر، أو عبر ميسر للطلب المباشر من الورش. الدفع
عند الاستلام متاح للطلبات حتى ١٬٠٠٠ ريال، وما فوق ذلك يُدفع مسبقاً إلكترونياً. وسائل الدفع المتاحة
تظهر في صفحة الدفع عند الطلب.

**English.** Electronic payment through Salla Pay in the storefront, or through Moyasar for a direct
order from a workshop. Cash on delivery is available up to SAR 1,000; above that, the order is paid
electronically in advance. The payment methods on offer are shown at checkout.

| Term | Term (AR) | Status |
|---|---|---|
| Salla Pay on the storefront | سلة باي في المتجر | **[decided]** |
| Moyasar for workshop orders | ميسر لطلبات الورش | **[decided]** — the product's own card adapter is Moyasar (`server/src/integrations/payments.ts`), unconfigured until its keys are set, and it refuses rather than pretending |
| Cash on delivery cap | سقف الدفع عند الاستلام | **[decided]** ١٬٠٠٠ ريال |
| Payment methods listed at checkout | وسائل الدفع المعروضة | **[owner input]** — the list is whatever the storefront has enabled at launch |

## 5. Returns

**العربية.** الإرجاع خلال ٧ أيام من الاستلام، والقطعة بحالتها الأصلية في عبوتها مع كل ما جاء معها.
السوائل (الزيت، سائل التبريد، سائل الفرامل) والبطارية لا تُرتجع بعد فتح العبوة. يُرد المبلغ على
نفس وسيلة الدفع.

**English.** Return within 7 days of delivery, with the item in its original packaging and everything
that came with it. Fluids (oil, coolant, brake fluid) and batteries are not returnable once the
packaging is opened. The refund goes back to the original payment method.

| Term | Term (AR) | Status |
|---|---|---|
| Return window | مدة الإرجاع | **[decided]** ٧ أيام من الاستلام |
| Condition | شرط القطعة | **[decided]** بحالتها الأصلية، بالعبوة الكاملة |
| Fuids and batteries | السوائل والبطاريات | **[decided]** لا تُرتجع بعد فتح العبوة |
| Refund method | طريقة الاسترداد | **[decided]** نفس وسيلة الدفع |
| Who pays the return delivery | من يتحمل تكلفة شحن الإرجاع | **[owner input]** `[RETURN_SHIPPING]` |
| Time to refund | مدة الاسترداد | **[owner input]** `[REFUND_DAYS]` |
| Wrong part sent | القطعة الخاطئة | **[owner input]** — proposed: we send the correct part and collect the wrong one at our cost |

## 6. Warranty

**العربية.** الضمان يغطي عيب التصنيع في القطعة، ولا يغطي الاستهلاك أو سوء التركيب أو سوء
الاستخدام. مدة الضمان يحددها المالك قبل نشر المتجر.

**English.** The warranty covers a manufacturing defect in the part. It does not cover wear, a bad fit
or misuse. The owner sets the warranty period before the store is published.

| Term | Status |
|---|---|
| Warranty scope | **[decided]** — manufacturing defect only |
| Warranty period | **[owner input]** `[WARRANTY_MONTHS]` |
| Who handles the claim | **[owner input]** `[WARRANTY_CLAIM]` — the store, or the workshop that fitted the part |

## 7. Batteries

**العربية.** البطاريات متاحة عند الإطلاق في الرياض فقط، وهي ضمن كتالوج الإرجاع لكن لا تُرتجع بعد
فتح العبوة. تُشحن وتُختبر قبل التسليم.

**English.** Batteries are available at launch in Riyadh only. They are inside the returns catalogue
but are not returnable once the packaging is opened. They are charged and tested before delivery.

## 8. Tax invoices

**العربية.** الفاتورة الضريبية للطلب في المتجر تصدر من سلس أوتو، وقد فُتحت البوابة لذلك: الربط مع
منصة «فاتورة»، ورابط الطلب من سلة إلى سلس أوتو. حتى تكتمل، تُصدر الفاتورة عبر تطبيق الفوترة في
سلة. وهذا كل ما يُقال علناً حتى ذلك الحين.

**English.** The tax invoice for a store order is issued by SALIS AUTO, and the gate for it is open:
Fatoora onboarding, and an order link from Salla to SALIS AUTO. Until that is done, the invoice is
issued through Salla's own ZATCA app. That is all that is said publicly until then.

The full gate, what may and may not be said, and the open questions are in `TAX_INVOICES.md`.

## 9. Contact

**العربية.** لأي سؤال عن قطعة أو طلب أو فاتورة: info@salisauto.app. وصفحة المتجر على
salisauto.app هي المرجع الوحيد لروابط المتجر وواتساب.

**English.** Any question about a part, an order or an invoice: info@salisauto.app. The store page on
salisauto.app is the single reference for the store link and WhatsApp.

| Term | Status |
|---|---|
| Email | **[decided]** info@salisauto.app |
| WhatsApp | **[owner input]** `[WHATSAPP_NUMBER]` — published when gate G2 of the social plan passes |
| Complaints | **[decided]** by email; answered by a person, not an autoresponder |

## 10. Owner inputs — needed before the storefront goes live

Nothing in this table is published, and no post or caption may state any of it, until it has a value.

| # | Input | Marker | Where it appears |
|---|---|---|---|
| 1 | Salla storefront URL | `[SALLA_STORE_URL]` | the store page on salisauto.app, every caption, the WhatsApp card |
| 2 | Per-item prices | `price_sar` in `catalogue.csv` | every listing |
| 3 | Stock counts | `stock_qty` in `catalogue.csv` | every listing |
| 4 | Manufacturer part numbers | `oem_ref` in `catalogue.csv` | the listing detail, once the supplier confirms |
| 5 | Delivery slots, cut-off and fee | `[DELIVERY_SLOTS]`, `[DELIVERY_FEE]` | checkout |
| 6 | Same-day delivery | `[SAME_DAY]` | checkout |
| 7 | Warranty period and claim route | `[WARRANTY_MONTHS]`, `[WARRANTY_CLAIM]` | the store page, the listing detail |
| 8 | Return shipping and refund time | `[RETURN_SHIPPING]`, `[REFUND_DAYS]` | the store page |
| 9 | Wrong-part handling | `[WRONG_PART]` | the store page, the listing detail |
| 10 | WhatsApp Business number | `[WHATSAPP_NUMBER]` | the store page, the WhatsApp card |
| 11 | Tax-adviser sign-off on the VAT and invoice wording | `[TAX_SIGN_OFF]` | the store page, every invoice line in a caption |

## 11. What the store never says

From `marketing/prelaunch/POSITIONING.md` §5 and `brand-completion/handoff/CLAIMS_EVIDENCE.md`:

- Never "ZATCA compliant", "certified", "approved", or "متوافق مع الزكاة والضريبة" — Phase 2 is
  built against a local mock and waits for Fatoora onboarding and tax-adviser sign-off.
- Never a delivery promise that has not been confirmed, and never a price that is not in
  `catalogue.csv`.
- Never a discount without full, approved terms, and never a "limited time" that has no end date.
- No other brand's logo on any listing, card or design — a brand name identifies fitment only.
- No measured result about the store ("orders delivered", "customer rating") until there are orders
  to measure.
