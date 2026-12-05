/** The starter templates (`STARTER_TEMPLATES`). Pure — no database. The
 *  contract has no test runner of its own, so its rules are tested here, the
 *  way `csv.test.ts` tests the import rules.
 *
 *  What is pinned: every starter is one the server would accept as written
 *  (`templateCreate`, the schema `POST /document-templates` validates with),
 *  renders with no placeholder left over, covers each printable kind in both
 *  languages, and marks what an organization must decide in square brackets.
 */
import { describe, expect, it } from 'vitest'
import {
  STARTER_TEMPLATES,
  TEMPLATE_SAMPLE_VALUES,
  checkTemplatePlaceholders,
  renderTemplate,
  starterBlanks,
  templateCreate,
} from '@salis/contract'

describe('starter templates', () => {
  it('offers an invoice, a quotation and a job order, each in Arabic and English', () => {
    expect(STARTER_TEMPLATES.map((s) => `${s.kind}:${s.locale}`).sort()).toEqual([
      'estimate:ar',
      'estimate:en',
      'invoice:ar',
      'invoice:en',
      'job-card:ar',
      'job-card:en',
    ])
    expect(new Set(STARTER_TEMPLATES.map((s) => s.key)).size).toBe(STARTER_TEMPLATES.length)
    expect(new Set(STARTER_TEMPLATES.map((s) => s.name)).size).toBe(STARTER_TEMPLATES.length)
  })

  it.each(STARTER_TEMPLATES.map((s) => [s.key, s] as const))('%s is a template the server accepts as a draft', (_key, starter) => {
    const parsed = templateCreate.safeParse({
      name: starter.name,
      kind: starter.kind,
      locale: starter.locale,
      body: starter.body,
      status: 'draft',
    })
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true)
    const check = checkTemplatePlaceholders(starter.kind, starter.body)
    expect(check.unknown).toEqual([])
    expect(check.malformed).toEqual([])
    /* A starter that named nothing would be boilerplate, not a template. */
    expect(check.used).toEqual(expect.arrayContaining(['org.name', 'customer.name']))
  })

  it.each(STARTER_TEMPLATES.map((s) => [s.key, s] as const))('%s renders with no placeholder left over', (_key, starter) => {
    const rendered = renderTemplate(starter.body, TEMPLATE_SAMPLE_VALUES[starter.locale])
    expect(rendered).not.toMatch(/\{\{|\}\}/)
  })

  it('writes each language in its own script', () => {
    for (const starter of STARTER_TEMPLATES) {
      const arabic = /[؀-ۿ]/.test(starter.body.replace(/\{\{[^}]*\}\}/g, ''))
      expect(arabic, starter.key).toBe(starter.locale === 'ar')
    }
  })

  it('marks what an organization must decide in square brackets, the same count in both languages', () => {
    for (const kind of ['invoice', 'estimate', 'job-card'] as const) {
      const [ar, en] = (['ar', 'en'] as const).map((locale) => {
        const starter = STARTER_TEMPLATES.find((s) => s.kind === kind && s.locale === locale)
        return (starter?.body.match(/\[[^\[\]\n]+\]/g) ?? []).length
      })
      expect(en, kind).toBeGreaterThan(0)
      expect(ar, kind).toBe(en)
    }
  })

  it('calls the invoice total a total, never the amount still due', () => {
    /* `invoice.total` is the whole invoice, not the balance after payments and
     * credits, so a part-paid invoice must not be told the total is owed. */
    for (const starter of STARTER_TEMPLATES.filter((s) => s.kind === 'invoice')) {
      const line = starter.body.split('\n').find((l) => l.includes('{{invoice.total}}')) ?? ''
      expect(line, starter.key).toMatch(starter.locale === 'ar' ? /^- إجمالي الفاتورة:/ : /^- Invoice total:/)
      expect(line, starter.key).not.toMatch(/Amount due|المبلغ المستحق/)
    }
  })

  it('lists the blanks still to fill in, once each, and none when they are gone', () => {
    expect(starterBlanks('Guaranteed for [30] days or [1,000] km; kept [30] days.')).toEqual(['[30]', '[1,000]'])
    expect(starterBlanks('Guaranteed for 30 days. {{customer.name}}')).toEqual([])
  })
})
