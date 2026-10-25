# 03 recovery math log — proposed annual-price hypothesis

**Run date:** 24 October 2026  
**Purpose:** Deterministic annual-invoice arithmetic for unapproved proposed price hypotheses only.  
**Method:** Python 3 standard-library `decimal.Decimal`; no network, package install, repository-source write, or external service used.

## Inputs

- Essentials monthly hypothesis: `Decimal('499')` SAR
- Professional monthly hypothesis: `Decimal('999')` SAR
- Network monthly hypothesis: `Decimal('2499')` SAR
- Annual-prepay discount hypothesis: `Decimal('0.10')`
- Formula: `monthly × 12 × (1 − discount)`
- Presentation: two decimal places; all totals are before applicable VAT.

## Actual command

```text
py -3 -c "from decimal import Decimal; plans=[('Essentials',Decimal('499')),('Professional',Decimal('999')),('Network',Decimal('2499'))]; discount=Decimal('0.10'); [print(f'{name}: monthly={monthly:.2f} SAR; twelve_months={(monthly*Decimal(12)):.2f} SAR; discount_10pct={(monthly*Decimal(12)*discount):.2f} SAR; annual_invoice_before_applicable_VAT={(monthly*Decimal(12)*(Decimal(1)-discount)):.2f} SAR') for name, monthly in plans]"
```

## Actual output

```text
Essentials: monthly=499.00 SAR; twelve_months=5988.00 SAR; discount_10pct=598.80 SAR; annual_invoice_before_applicable_VAT=5389.20 SAR
Professional: monthly=999.00 SAR; twelve_months=11988.00 SAR; discount_10pct=1198.80 SAR; annual_invoice_before_applicable_VAT=10789.20 SAR
Network: monthly=2499.00 SAR; twelve_months=29988.00 SAR; discount_10pct=2998.80 SAR; annual_invoice_before_applicable_VAT=26989.20 SAR
```

(The console visually wrapped two long lines; the values above are transcribed exactly as the command emitted.)

## Result interpretation

- Essentials proposed annual invoice: `SAR 5,389.20` before applicable VAT.
- Professional proposed annual invoice: `SAR 10,789.20` before applicable VAT.
- Network proposed annual invoice: `SAR 26,989.20` before applicable VAT.

These are unapproved hypotheses. They are not existing subscription prices, payment instructions, tax calculations, or a replacement for the confidential guide’s 15% annual policy. Invoice rounding and VAT treatment remain finance decisions.
