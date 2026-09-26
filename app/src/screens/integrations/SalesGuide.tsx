import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Sales Guide (BLK-013 wave 2, pack AG) — reclassified CONTENT_ONLY.
 *
 *  The reference screen (project/spec-shots/235-Sales-Guide.png) is a
 *  training handbook for service advisors: the stages of a service sale, the
 *  steps and tips for each, suggested answers to common objections, and
 *  pointers to the tools. None of it is a record — nothing is created, nobody's
 *  data is shown, no figure is claimed — so there is no collection for it to
 *  read even in principle, the same reason the auth and public pages carry
 *  CONTENT_ONLY (`app/scripts/build-registry.mjs`, `guideContent`). It used to
 *  render a GapCard waiting for a `salesGuide` collection that would only ever
 *  have held this same fixed text.
 *
 *  The copy is product guidance written for this screen: no performance
 *  statistic, conversion rate or success figure appears, because none is
 *  measured. Every string is translated. The Resources tab links to the real
 *  screens an advisor uses to act on it. */
const STAGES = [
  {
    icon: 'Users',
    title: 'Greet the customer',
    summary: 'The first minute sets the tone of the visit.',
    steps: ['Greet the customer as soon as they arrive', 'Introduce yourself by name', 'Ask how you can help today'],
    tips: ['Use the customer’s name if they have visited before', 'Check the vehicle’s history before they finish explaining'],
  },
  {
    icon: 'Search',
    title: 'Understand the need',
    summary: 'Listen before suggesting anything.',
    steps: ['Ask open questions about what they noticed', 'Confirm how the vehicle is used day to day', 'Repeat the concern back to confirm you understood'],
    tips: ['Let the customer finish before answering', 'Write the concern on the job card in their words'],
  },
  {
    icon: 'ClipboardCheck',
    title: 'Inspect and explain',
    summary: 'Show what was found, not only what it costs.',
    steps: ['Inspect the vehicle and record findings with photos', 'Separate safety items from recommended maintenance', 'Explain each finding in plain language'],
    tips: ['Point to the photo or the part while explaining', 'Say clearly which items can safely wait'],
  },
  {
    icon: 'FileText',
    title: 'Present the estimate',
    summary: 'A clear estimate is easier to approve.',
    steps: ['Walk through the estimate line by line', 'State the total including VAT', 'Give the time the work will take'],
    tips: ['Offer a service package where one fits the need', 'Record any declined item so it can be followed up'],
  },
  {
    icon: 'CheckCircle',
    title: 'Close and follow up',
    summary: 'Agree the next step before the customer leaves.',
    steps: ['Confirm the approved work and the collection time', 'Explain how the customer will be updated', 'Book the next service while they are here'],
    tips: ['Follow up on declined work at the agreed date', 'Thank the customer at hand-over and invite feedback'],
  },
] as const

const SCRIPTS = [
  { objection: 'It is too expensive.', response: 'Walk through what each line covers, separate what is urgent from what can wait, and offer to do the safety items today.' },
  { objection: 'I need to think about it.', response: 'Agree, record the items on the estimate, and offer to send it so they can decide — then follow up on the date you agree.' },
  { objection: 'Another workshop quoted less.', response: 'Ask what the other quote includes, compare like for like, and explain the parts and workmanship behind your price.' },
  { objection: 'Can it wait until next time?', response: 'Say honestly which items are safe to leave, record the rest as declined, and set a reminder to follow up.' },
] as const

const TIPS = [
  'Keep promises about time: update the customer before a delay, not after.',
  'Use the vehicle history so the customer never has to repeat themselves.',
  'Recommend only what the inspection found.',
  'Record every declined item so the follow-up is not forgotten.',
  'Ask for feedback after every hand-over.',
] as const

const RESOURCES = [
  { icon: 'Package', label: 'Canned Jobs', description: 'Priced service packages to add to an estimate.', to: '/canned-jobs' },
  { icon: 'FileText', label: 'Estimates', description: 'Prepare and send estimates for approval.', to: '/estimates' },
  { icon: 'XCircle', label: 'Declined Jobs', description: 'Declined work to follow up.', to: '/declined-jobs' },
  { icon: 'Star', label: 'Customer Loyalty', description: 'A customer’s points and tier.', to: '/customer-loyalty' },
] as const

type TabId = 'process' | 'scripts' | 'tips' | 'resources'
const TABS: readonly { id: TabId; label: string; icon: string }[] = [
  { id: 'process', label: 'Sales Process', icon: 'Target' },
  { id: 'scripts', label: 'Scripts & Responses', icon: 'MessageSquare' },
  { id: 'tips', label: 'Performance Tips', icon: 'TrendingUp' },
  { id: 'resources', label: 'Resources', icon: 'BookOpen' },
]

export function SalesGuide() {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const [tab, setTab] = useState<TabId>('process')

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <FeatureHeader icon="BookOpen" title="Sales Guide" subtitle="Sales guidance and resources for service advisors" />
      <div role="tablist" aria-label={t('Sales Guide')} className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            variant={tab === item.id ? 'primary' : 'outline'}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} size={15} />
            {t(item.label)}
          </Button>
        ))}
      </div>

      {tab === 'process' ? (
        <ol className="m-0 grid list-none gap-4 p-0">
          {STAGES.map((stage, index) => (
            <li key={stage.title}>
              <Card className="flex flex-col gap-3 p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-salis-gradient font-bold text-white" aria-hidden>
                    {index + 1}
                  </span>
                  <Icon name={stage.icon} size={18} className="text-salis-blue" />
                  <h2 className="m-0 text-[15px] font-bold text-heading">{t(stage.title)}</h2>
                </div>
                <p className="m-0 text-[13px] text-muted">{t(stage.summary)}</p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="m-0 mb-1.5 text-[13px] font-semibold text-heading">{t('Steps')}</h3>
                    <ol className="m-0 grid gap-1 ps-5 text-[13px] text-body">
                      {stage.steps.map((step) => (
                        <li key={step}>{t(step)}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3 className="m-0 mb-1.5 text-[13px] font-semibold text-heading">{t('Tips')}</h3>
                    <ul className="m-0 grid gap-1 ps-5 text-[13px] text-body">
                      {stage.tips.map((tip) => (
                        <li key={tip}>{t(tip)}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      ) : null}

      {tab === 'scripts' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {SCRIPTS.map((script) => (
            <Card key={script.objection} className="flex flex-col gap-2 p-5">
              <p className="m-0 text-[13px] font-semibold text-heading">“{t(script.objection)}”</p>
              <p className="m-0 text-[13px] text-body">{t(script.response)}</p>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'tips' ? (
        <Card className="p-5">
          <ul className="m-0 grid gap-2 ps-5 text-[13px] text-body">
            {TIPS.map((tip) => (
              <li key={tip}>{t(tip)}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      {tab === 'resources' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {RESOURCES.map((resource) => (
            <Card key={resource.to} className="flex items-start justify-between gap-3 p-5">
              <div className="flex items-start gap-3">
                <Icon name={resource.icon} size={18} className="mt-0.5 text-salis-blue" />
                <div>
                  <p className="m-0 text-[13px] font-semibold text-heading">{t(resource.label)}</p>
                  <p className="m-0 text-[12.5px] text-muted">{t(resource.description)}</p>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => navigate(resource.to)} aria-label={`${t('Open')}: ${t(resource.label)}`}>
                {t('Open')}
              </Button>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  )
}
