import { useT } from '@/providers/PreferencesProvider'
import { usePageMeta } from './usePageMeta'
import { SectionIntro } from './sections/SectionIntro'
import { FaqList, type FaqItem } from './sections/FaqList'

/** PublicPortal.FAQ — `project/PublicPortal.FAQ.dc.html`. */
const FAQS: readonly FaqItem[] = [
  {
    question: 'What does SALIS AUTO cover?',
    answer: 'It covers thirteen functional domains on one tenancy, and carries each job from check-in through inspection, estimate, repair and quality check to delivery.',
  },
  {
    question: 'How does the customer approve an estimate?',
    answer: 'The customer signs the estimate before work starts, and the technician who did the repair cannot pass its quality check.',
  },
  {
    question: 'Does SALIS AUTO support ZATCA e-invoicing?',
    answer: 'It is built for ZATCA Phase 2: UBL 2.1 invoices with a TLV QR code, a hash chain, an X.509 signature and Fatoora clearance. The pipeline is implemented; production onboarding is in progress.',
  },
  {
    question: "How is each workshop's data kept separate?",
    answer: 'Every row carries its organisation and its branch, and the database decides who may read it.',
  },
  {
    question: 'Is there an audit trail?',
    answer: 'Status changes and approvals are recorded against the job-card lifecycle. Extending consistent audit logging across every module is in progress.',
  },
  {
    question: 'Are Arabic and English both supported?',
    answer: 'Yes, Arabic and English, right to left included.',
  },
]

export function PublicFaq() {
  const t = useT()
  usePageMeta({
    title: t('FAQ — SALIS AUTO'),
    description: t('Frequently asked questions'),
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  })

  return (
    <div className="mx-auto max-w-[800px] animate-fade-up motion-reduce:animate-none px-5 py-10 md:px-10 md:py-[60px]">
      <SectionIntro centered title="FAQ" subtitle="Frequently asked questions" />
      <FaqList items={FAQS} />
    </div>
  )
}
