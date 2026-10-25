import { writeFileSync } from 'node:fs';

const outputPath = 'C:\\Users\\Salisco\\OneDrive\\Desktop\\SalisAuto-Unified\\outputs\\marketing-department-build-2026-10-24\\07-search-ad-drafts.csv';
const headlineCap = 30;
const descriptionCap = 90;
const now = '2026-10-24';

const drafts = [
  {
    draft_id: '07-C-EN-01',
    experiment_id: '07-C',
    workflow_theme: 'Job-card workflow',
    language: 'English',
    market_scope: 'Riyadh first-market hypothesis',
    candidate_audience: 'Independent-workshop decision-makers in Riyadh (hypothesis)',
    headline_1: 'Job Cards for Riyadh Workshops',
    headline_2: 'Workshop Job Workflow Draft',
    headline_3: 'Request a Workflow Walkthrough',
    description_1: 'Draft for Riyadh workshop teams assessing a clearer job-card workflow.',
    description_2: 'Request a workflow walkthrough. Final destination and release remain pending.',
    proposed_keywords: 'workshop management software Riyadh; auto workshop job cards; garage job card software; workshop workflow software',
    proposed_consumer_intent_exclusions: 'car repair near me; mobile mechanic; towing; used car parts; car wash; vehicle inspection; workshop jobs'
  },
  {
    draft_id: '07-C-EN-02',
    experiment_id: '07-C',
    workflow_theme: 'Estimate-approval workflow',
    language: 'English',
    market_scope: 'Riyadh first-market hypothesis',
    candidate_audience: 'Independent-workshop decision-makers in Riyadh (hypothesis)',
    headline_1: 'Workshop Estimate Workflow',
    headline_2: 'Review Estimate Approvals',
    headline_3: 'Request a Workflow Walkthrough',
    description_1: 'Draft for Riyadh workshop teams reviewing estimate approval and job workflow.',
    description_2: 'Request a workflow walkthrough. Product, Arabic and destination reviews are pending.',
    proposed_keywords: 'workshop estimate software; auto repair estimate system; workshop approval workflow; Riyadh garage software',
    proposed_consumer_intent_exclusions: 'car repair near me; mobile mechanic; towing; used car parts; car wash; vehicle inspection; workshop jobs'
  },
  {
    draft_id: '07-C-EN-03',
    experiment_id: '07-C',
    workflow_theme: 'Parts-and-invoicing workflow',
    language: 'English',
    market_scope: 'Riyadh first-market hypothesis',
    candidate_audience: 'Independent-workshop decision-makers in Riyadh (hypothesis)',
    headline_1: 'Parts and Invoice Workflow',
    headline_2: 'Workshop Parts Process Draft',
    headline_3: 'Request a Workflow Walkthrough',
    description_1: 'Draft for workshop teams reviewing parts visibility and invoicing workflow.',
    description_2: 'Request a workflow walkthrough. Final route and release approval are pending.',
    proposed_keywords: 'workshop inventory and invoicing software; auto parts workflow software; garage invoicing software; workshop parts management',
    proposed_consumer_intent_exclusions: 'car repair near me; mobile mechanic; towing; used car parts; car wash; vehicle inspection; workshop jobs'
  },
  {
    draft_id: '07-C-AR-01',
    experiment_id: '07-C',
    workflow_theme: 'سير أوامر العمل',
    language: 'Arabic',
    market_scope: 'فرضية السوق الأول: الرياض',
    candidate_audience: 'صانعو القرار في الورش المستقلة بالرياض (فرضية)',
    headline_1: 'سير أوامر عمل الورشة',
    headline_2: 'مسودة سير عمل للورش',
    headline_3: 'اطلب عرضًا لسير العمل',
    description_1: 'مسودة لفرق الورش في الرياض التي تراجع سير أوامر العمل والتقديرات والفواتير.',
    description_2: 'اطلب عرضًا لسير العمل. الوجهة النهائية وإطلاق المنتج ما زالا قيد المراجعة.',
    proposed_keywords: 'برنامج إدارة ورش الرياض; برنامج أوامر عمل ورش السيارات; نظام إدارة ورشة سيارات; برنامج ورش سيارات',
    proposed_consumer_intent_exclusions: 'تصليح سيارات قريب مني; ميكانيكي متنقل; سطحة; قطع غيار مستعملة; غسيل سيارات; فحص سيارات; وظائف ورش سيارات'
  },
  {
    draft_id: '07-C-AR-02',
    experiment_id: '07-C',
    workflow_theme: 'سير اعتماد التقديرات',
    language: 'Arabic',
    market_scope: 'فرضية السوق الأول: الرياض',
    candidate_audience: 'صانعو القرار في الورش المستقلة بالرياض (فرضية)',
    headline_1: 'إدارة تقديرات الورش',
    headline_2: 'راجع اعتماد التقديرات',
    headline_3: 'اطلب عرضًا لسير العمل',
    description_1: 'مسودة لورش الرياض التي تراجع اعتماد التقديرات وخطوات أوامر العمل.',
    description_2: 'اطلب عرضًا لسير العمل. مراجعة العربية والمنتج والوجهة ما زالت معلقة.',
    proposed_keywords: 'برنامج تقديرات ورش السيارات; نظام موافقات تقديرات السيارات; برنامج عروض أسعار للورش; برنامج ورش الرياض',
    proposed_consumer_intent_exclusions: 'تصليح سيارات قريب مني; ميكانيكي متنقل; سطحة; قطع غيار مستعملة; غسيل سيارات; فحص سيارات; وظائف ورش سيارات'
  },
  {
    draft_id: '07-C-AR-03',
    experiment_id: '07-C',
    workflow_theme: 'سير قطع الغيار والفواتير',
    language: 'Arabic',
    market_scope: 'فرضية السوق الأول: الرياض',
    candidate_audience: 'صانعو القرار في الورش المستقلة بالرياض (فرضية)',
    headline_1: 'قطع الغيار وفواتير الورش',
    headline_2: 'مسودة سير قطع الغيار',
    headline_3: 'اطلب عرضًا لسير العمل',
    description_1: 'مسودة لفرق الورش التي تراجع متابعة قطع الغيار وسير الفواتير.',
    description_2: 'اطلب عرضًا لسير العمل. المسار النهائي وموافقة الإطلاق ما زالا معلقين.',
    proposed_keywords: 'برنامج مخزون وفواتير الورش; نظام قطع غيار وفواتير السيارات; برنامج إدارة قطع غيار الورش; برنامج فواتير ورشة سيارات',
    proposed_consumer_intent_exclusions: 'تصليح سيارات قريب مني; ميكانيكي متنقل; سطحة; قطع غيار مستعملة; غسيل سيارات; فحص سيارات; وظائف ورش سيارات'
  }
];

const countCodePoints = (value) => Array.from(value).length;
const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
const fields = [
  'draft_id', 'experiment_id', 'workflow_theme', 'language', 'market_scope', 'candidate_audience',
  'status', 'review_status', 'headline_1', 'headline_1_codepoints', 'headline_2', 'headline_2_codepoints',
  'headline_3', 'headline_3_codepoints', 'description_1', 'description_1_codepoints', 'description_2',
  'description_2_codepoints', 'proposed_keywords', 'proposed_consumer_intent_exclusions',
  'planned_destination_domain', 'final_url', 'destination_pending', 'upload_ready', 'platform',
  'headline_cap_codepoints', 'description_cap_codepoints', 'cap_basis', 'budget_reference', 'copy_notes',
  'no_launch_status'
];

const validationLines = [
  '07 recovery character validation',
  `run_date=${now}`,
  'tool=Node.js Array.from(value).length',
  'count_basis=Unicode code points; no normalization was applied',
  `headline_cap_codepoints=${headlineCap} (self-imposed drafting cap; not a verified platform specification)`,
  `description_cap_codepoints=${descriptionCap} (self-imposed drafting cap; not a verified platform specification)`,
  `draft_sets=${drafts.length}`,
  'platform=unselected; no account, campaign, upload, final URL, or spend was created',
  ''
];

for (const draft of drafts) {
  for (const field of ['headline_1', 'headline_2', 'headline_3']) {
    const count = countCodePoints(draft[field]);
    if (count > headlineCap) throw new Error(`${draft.draft_id} ${field}: ${count} > ${headlineCap}`);
    draft[`${field}_codepoints`] = count;
    validationLines.push(`${draft.draft_id},${field},${count},cap=${headlineCap},PASS,${draft[field]}`);
  }
  for (const field of ['description_1', 'description_2']) {
    const count = countCodePoints(draft[field]);
    if (count > descriptionCap) throw new Error(`${draft.draft_id} ${field}: ${count} > ${descriptionCap}`);
    draft[`${field}_codepoints`] = count;
    validationLines.push(`${draft.draft_id},${field},${count},cap=${descriptionCap},PASS,${draft[field]}`);
  }
  Object.assign(draft, {
    status: 'DRAFT — not upload-ready',
    review_status: 'Pending owner, product, native Arabic, legal/privacy, finance and platform-policy review',
    planned_destination_domain: 'salisauto.app',
    final_url: '',
    destination_pending: 'true',
    upload_ready: 'false',
    platform: 'Unselected',
    headline_cap_codepoints: headlineCap,
    description_cap_codepoints: descriptionCap,
    cap_basis: 'Self-imposed drafting caps; verify selected platform documentation before upload',
    budget_reference: 'SAR 8,000–10,000/month planning range for proposed Dec 2026–Mar 2027; not a campaign budget or spend approval',
    copy_notes: 'No price, performance, certification, availability, trial, final route or customer-result claim. DRAFT pending review.',
    no_launch_status: 'NOT LAUNCHED — no account, campaign, keyword, negative keyword, bid, tracking, destination URL, payment method or spend created.'
  });
}

const csv = [fields.map(escapeCsv).join(','), ...drafts.map((draft) => fields.map((field) => escapeCsv(draft[field] ?? '')).join(','))].join('\n') + '\n';
writeFileSync(outputPath, csv, 'utf8');
validationLines.push('', 'result=PASS', `csv_written=${outputPath}`);
process.stdout.write(validationLines.join('\n') + '\n');
