# 64 — Marketing Operations Playbook

## 1. Purpose

Marketing Ops translates plan 06 (Marketing) into infrastructure: the MarTech stack, attribution model, campaign discipline, and reporting cadence that make marketing measurable and scalable.

## 2. Principles

1. Every dollar tracked back to a dashboard.
2. UTM discipline is non-negotiable.
3. Source of truth for marketing data is one tool, not five.
4. Privacy-first measurement (PDPL).
5. Campaigns ship with their tracking, or they don't ship.

## 3. MarTech stack

| Function | Tool | Notes |
|---|---|---|
| Web analytics | PostHog (self-hosted, in-Kingdom) | PDPL-friendly |
| Tag management | Built-in, self-hosted | |
| CRM (shared with sales) | HubSpot / Salesforce / Pipedrive | |
| Email | Mailchimp / Customer.io / native | Bilingual |
| Marketing automation | Customer.io / HubSpot | |
| Webinar | Zoom Webinars + recording | |
| SEO | Ahrefs / SimilarWeb | |
| Content management | Headless CMS + Next.js site | |
| Social scheduling | Buffer / Hootsuite / native | |
| Ad platforms | LinkedIn, Google, Twitter, Snapchat, Meta | |
| Landing-page builder | In-house Next.js + tooling | |
| Forms | Native + spam protection | |
| Reverse-ETL | Hightouch / Census | |

## 4. Attribution model

- First-touch: campaign that introduced the brand
- Last-touch: campaign that drove the conversion
- Multi-touch (linear / time-decay): full-journey credit
- Source of truth: warehouse-side modeled by data team
- Reported: first + last + multi-touch
- Channel rollups standardized

## 5. UTM convention

- utm_source: channel (linkedin, google, organic, email, etc.)
- utm_medium: paid, organic, social, email, referral, etc.
- utm_campaign: campaign code (YYYYQ-name)
- utm_content: variant (carousel-a, text-b, etc.)
- utm_term: keyword where applicable
- Template generator + linting tool used company-wide

## 6. Campaign lifecycle

```
Brief -> Plan -> Build -> Launch -> Monitor -> Retrospective -> Archive
```

Brief includes:
- Goal (MQLs, brand, retargeting)
- Audience
- Channels
- Budget
- Tracking plan (events, UTMs)
- KPIs
- Owner

Retrospective within 14 days of campaign end.

## 7. SEO operations

- Keyword universe maintained (Arabic + English)
- Page-level targeting
- Content calendar (plan 06)
- Tech-SEO audit quarterly
- Backlink monitoring
- Site speed under perf budgets

## 8. Lead lifecycle definitions

- Subscriber
- Lead
- MQL (qualified by behavior threshold + fit)
- SAL (sales-accepted)
- SQL (sales-qualified after discovery)
- Pilot, Won, Lost (sync with sales-ops definitions in plan 63)

## 9. SLAs across teams

- MQL → sales hand-off: 15 minutes
- Webinar registrant → follow-up email: 1 hour
- Whitepaper download → nurture entry: 24 hours
- Inbound demo request → human follow-up: 4 hours

## 10. Nurture flows

- New subscriber: 5-touch educational series in Arabic
- Webinar registrant: pre + post sequences
- Pilot signup: 7-day welcome + activation cadence
- Sales-disqualified: long-term nurture monthly
- Lost-deal: 6-month re-engagement
- Customer (existing): newsletter + release announcements

## 11. Personalization rules

- Tier-aware messaging
- Language preference respected
- Channel preference respected
- Quiet hours respected
- Frequency caps enforced

## 12. Compliance

- PDPL: explicit consent for marketing
- Unsubscribe links: visible and respected
- Records retention per data policy
- Annual marketing-list cleanup

## 13. Budget and pacing

- Quarterly allocation per channel
- Weekly pacing reviewed
- Reallocations approved monthly
- Vendor renewals reviewed quarterly

## 14. Dashboards

- Daily: web traffic, demo requests
- Weekly: MQLs, channel performance, CAC
- Monthly: full funnel, campaign retro, content performance
- Quarterly: attribution deep-dive, channel ROI, pipeline contribution

## 15. Asset management

- Brand assets in DAM (plan 21)
- Campaign assets versioned
- License tracking
- Translation memory for messaging consistency

## 16. Integrations

- Marketing → Sales (CRM)
- Marketing → Product (event taxonomy)
- Marketing → Finance (spend reconciliation)
- Marketing → Customer Success (NPS, customer stories)

## 17. KPIs (Marketing Ops)

| KPI | Target |
|---|---|
| UTM compliance | 100% |
| Campaign tracking-plan completeness | 100% |
| MQL handoff SLA (15 min) | >= 95% hit |
| Attribution-model freshness | weekly refresh |
| Marketing-tool spend / total marketing spend | < 12% |
| Email deliverability | > 98% |
| List hygiene (bounce rate) | < 2% |
| PDPL compliance issues | 0 |
