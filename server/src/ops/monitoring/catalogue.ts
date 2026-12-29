/** The alert catalogue (MVP-26 · C050) — the one list of failure surfaces the
 *  minimum monitoring deployment watches, as code instead of prose.
 *
 *  `docs/29_OPERATIONS_DEVOPS/ON_CALL.md` §5 defines alert routes A-01…A-19
 *  with thresholds marked [D] proposed. That table is normative but inert:
 *  nothing loads a markdown table. This module is the executable half — the
 *  subset Prometheus can evaluate today from what the API actually emits
 *  (`server/src/observability/metrics.ts`, the two probes) plus the two
 *  exporter surfaces the deployment pack adds (a blackbox probe on `/ready`,
 *  the backup textfile `server/src/ops/backup/status.ts` renders). A test
 *  cross-checks every `expression` against `deploy/monitoring/rules/alerts.yml`,
 *  so the file and this catalogue cannot drift apart silently.
 *
 *  **Seven surfaces, fixed by the brief:** api, auth, jobs, payments, ZATCA,
 *  backups, db. Each entry says which ON_CALL alerts it implements and which
 *  rung answers (§4) — roles, never names: the named-person roster is the
 *  operator's (`deploy/monitoring/oncall-roster.example.json` is a template
 *  whose placeholders the loader refuses, so it can never masquerade as a
 *  real roster inside a test or a drill).
 *
 *  **What is deliberately absent:** A-13, A-14, A-15, A-18 and A-19 have no
 *  PromQL here because no metric the API exports can express them (a log
 *  line, a SQL deadline check, a certificate date, a JSON file's age,
 *  disk free). ON_CALL §5 already assigns each to the tool that can watch it
 *  (log alert, SQL check, host exporter); `watchedBy` below repeats that
 *  assignment so a reader of this catalogue is never left wondering whether
 *  the gap is an oversight. Silence in Prometheus is not silence in the
 *  deployment.
 */
import type { AlertCatalogueEntry, ObservabilityClass } from '@salis/contract'

/** Where an entry's signal actually lives. Only `metrics`, `probe` and
 *  `textfile` entries carry a Prometheus expression; `cron`, `log`, `sql-check`,
 *  `file-check` and `host` are operator-side checks the runbook names, listed
 *  here precisely so their absence from the rules file is a documented fact
 *  rather than a missing row. */
export type WatchedBy = 'metrics' | 'probe' | 'cron' | 'log' | 'sql-check' | 'textfile' | 'file-check' | 'host'

export interface CatalogueAlert extends AlertCatalogueEntry {
  /** The Prometheus alert name in `deploy/monitoring/rules/alerts.yml`.
   *  Null for operator-side checks with no rule. */
  prometheusAlert: string | null
  /** One-line PromQL, single-quoted in the rules file so a test can compare
   *  this string against the file byte-for-byte. Null when `watchedBy` is
   *  not `metrics`/`probe`. */
  expression: string | null
  /** How long the condition must hold before firing (ON_CALL §5). */
  for: string | null
  watchedBy: WatchedBy
}

/** The catalogue. Order is presentation order: the seven surfaces in the
 *  order the brief lists them, monitoring-integrity alerts last. */
export const ALERT_CATALOGUE: readonly CatalogueAlert[] = [
  {
    id: 'api-5xx-ratio',
    class: 'api',
    severity: 'P1',
    implements: ['A-04'],
    prometheusAlert: 'Salis5xxRatioHigh',
    expression:
      "sum(rate(http_requests_total{job=\"salis-api\",status_class=\"5xx\"}[5m])) / sum(rate(http_requests_total{job=\"salis-api\"}[5m])) > 0.05",
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'More than 5% of API responses are server errors (A-04). At 20% the critical variant A-05 applies.',
      ar: 'أكثر من 5٪ من استجابات الواجهة أخطاء خادم (A-04). وعند 20٪ تنطبق الحالة الحرجة A-05.',
    },
  },
  {
    id: 'api-5xx-ratio-critical',
    class: 'api',
    severity: 'P0',
    implements: ['A-05'],
    prometheusAlert: 'Salis5xxRatioCritical',
    expression:
      "sum(rate(http_requests_total{job=\"salis-api\",status_class=\"5xx\"}[5m])) / sum(rate(http_requests_total{job=\"salis-api\"}[5m])) > 0.20",
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call, then L2 incident commander',
    summary: {
      en: 'More than 20% of API responses are server errors (A-05): a quarter of the traffic is failing. Grade P0 and page the incident commander.',
      ar: 'أكثر من 20٪ من استجابات الواجهة أخطاء خادم (A-05): ربع الطلبات يفشل. صنّفه P0 واستدعِ قائد الحادث.',
    },
  },
  {
    id: 'api-latency-p95',
    class: 'api',
    severity: 'P2',
    implements: ['A-07'],
    prometheusAlert: 'SalisLatencyP95High',
    expression:
      'histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="salis-api",route!="unmatched"}[5m]))) > 1',
    for: '10m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The 95th percentile request duration is above one second (A-07). Read it as a percentile, not a maximum: the buckets the API ships bound what can be said about it.',
      ar: 'المئين 95 من زمن الطلبات يتجاوز ثانية واحدة (A-07). اقرأه كـ مئين لا كحد أقصى: حدود الد-histogram هي ما يحدّ ما يمكن قوله عنه.',
    },
  },
  {
    id: 'api-latency-p95-critical',
    class: 'api',
    severity: 'P1',
    implements: ['A-08'],
    prometheusAlert: 'SalisLatencyP95Critical',
    expression:
      'histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="salis-api",route!="unmatched"}[5m]))) > 2.5',
    for: '10m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The 95th percentile request duration is above 2.5 seconds (A-08). Check the database connections first (ON_CALL §7.1).',
      ar: 'المئين 95 من زمن الطلبات يتجاوز 2.5 ثانية (A-08). تحقّق من اتصالات قاعدة البيانات أولًا (ON_CALL §7.1).',
    },
  },
  {
    id: 'api-restart-loop',
    class: 'api',
    severity: 'P1',
    implements: ['A-09'],
    prometheusAlert: 'SalisRestartLoop',
    expression: 'changes(process_start_time_seconds{job="salis-api"}[15m]) > 2',
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The API process restarted more than twice in fifteen minutes (A-09). A boot refusal names the variable that caused it — read the log line with the refusal.',
      ar: 'أُعيد تشغيل عملية الواجهة أكثر من مرتين خلال خمس عشرة دقيقة (A-09). رفض الإقلاع يسمّي المتغيّر المسبّب — اقرأ سطر السجل المرتبط به.',
    },
  },
  {
    id: 'api-event-loop-lag',
    class: 'api',
    severity: 'P2',
    implements: ['A-10'],
    prometheusAlert: 'SalisEventLoopLag',
    expression: 'nodejs_eventloop_lag_seconds{job="salis-api",quantile="0.99"} > 0.5',
    for: '15m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The event loop is lagging by more than half a second at the 99th percentile (A-10). The percentile is measured since process start, so it reacts slowly to a fresh spike.',
      ar: 'حلقة الأحداث تتأخر بأكثر من نصف ثانية عند المئين 99 (A-10). المئين يُقاس منذ بدء العملية، لذا يتفاعل ببطء مع الطفرات الجديدة.',
    },
  },
  {
    id: 'api-memory-high',
    class: 'api',
    severity: 'P2',
    implements: ['A-11'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'host',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Resident memory above 85% of the instance limit (A-11). The limit belongs to the container runtime, not to this repository, so the rule is written on the host exporter the operator runs. Look for a steady climb in the V8 heap, which suggests a leak.',
      ar: 'الذاكرة المقيمة تتجاوز 85٪ من حد النسخة (A-11). الحد يخصّ مُشغّل الحاويات لا هذا المستودع، لذا تُكتب القاعدة على مصدّر المضيف الذي يشغّله المشغّل. ابحث عن تصاعد ثابت في ذاكرة V8، وهو ما يشير إلى تسريب.',
    },
  },
  {
    id: 'backups-disk-low',
    class: 'backups',
    severity: 'P1',
    implements: ['A-19'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'host',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Free disk on the volumes holding the backup, media and document directories below 15% (A-19). The paths belong to the deployment, so the rule is written on the host exporter. Never delete anything under the media or document directories to free space — they are customer evidence.',
      ar: 'المساحة الحرة على الأقراص التي تحمل مجلدات النسخ الاحتياطية والصور والمستندات أقل من 15٪ (A-19). المسارات تخصّ النشر، لذا تُكتب القاعدة على مصدّر المضيف. لا تحذف شيئًا من مجلدي الصور والمستندات لتحرير مساحة — فهي أدلة عميل.',
    },
  },
  {
    id: 'backups-drill-stale',
    class: 'backups',
    severity: 'P2',
    implements: ['A-18'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'file-check',
    responderRole: 'L1 on-call, then whoever owns the drill',
    summary: {
      en: 'The last recorded restore drill is older than 25 days (A-18; the release gate fails at 30). The date lives in a committed record, not in a series, so the check is a file read.',
      ar: 'آخر فحص استعادة مسجل أقدم من 25 يومًا (A-18؛ وبوابة الإصدار تفشل عند 30). التاريخ في سجل مُودَع لا في سلسلة قياس، لذا يكون الفحص بقراءة ملف.',
    },
  },
  {
    id: 'db-readiness-external',
    class: 'db',
    severity: 'P0',
    implements: ['A-03'],
    prometheusAlert: 'SalisNotReady',
    expression: 'probe_success{job="salis-ready-external"} == 0',
    for: '2m',
    watchedBy: 'probe',
    responderRole: 'L1 on-call, then L2 incident commander',
    summary: {
      en: 'The external readiness check on /ready failed twice in a row: the API cannot serve traffic (A-03).',
      ar: 'فش فحص الجاهزية الخارجي على /ready مرتين متتاليتين: لا تستطيع الواجهة خدمة الطلبات (A-03).',
    },
  },
  {
    id: 'db-connections-high',
    class: 'db',
    severity: 'P1',
    implements: ['A-16'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'sql-check',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Database connections at 90% of the budget (A-16): instances times DATABASE_POOL_MAX against max_connections. Needs the postgres exporter or the ON_CALL §7.1 SQL check; the API exports no pool gauge.',
      ar: 'اتصالات قاعدة البيانات عند 90٪ من المخصص (A-16): عدد النسخ × DATABASE_POOL_MAX مقابل max_connections. يتطلب مصدّر postgres أو فحص SQL في ON_CALL §7.1؛ الواجهة لا تصدر مقياس تجميع.',
    },
  },
  {
    id: 'auth-login-failure-storm',
    class: 'auth',
    severity: 'P2',
    implements: ['A-12'],
    prometheusAlert: 'SalisLoginFailureStorm',
    expression:
      "sum(rate(http_requests_total{job=\"salis-api\",route=\"/api/v1/auth/login\",status_class=\"4xx\"}[5m])) * 60 > 30",
    for: '10m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Sustained failed sign-ins (A-12): credential stuffing, a TRUST_PROXY misconfiguration, or one locked account.',
      ar: 'محاولات دخول فاشلة متواصلة (A-12): هجوم بيانات دخول مسروقة، أو خطأ في TRUST_PROXY، أو حساب واحد مقفل.',
    },
  },
  {
    id: 'jobs-zatca-drain',
    class: 'jobs',
    severity: 'P1',
    implements: ['A-13'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'log',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The API logged that its ZATCA queue worker failed (A-13): ZATCA is misconfigured or an organization failed. The API runs the worker itself every five minutes, with no cron entry. Watched by a log alert, not a metric.',
      ar: 'سجّلت الواجهة أن عامل طابور هيئة الزكاة والضريبة والجمارك فشل (A-13): الإعداد خاطئ أو فشلت منشأة. تشغّل الواجهة العامل بنفسها كل خمس دقائق دون مهمة cron. يراقبه تنبيه على السجلات وليس مقياسًا.',
    },
  },
  {
    id: 'payments-provider-routes',
    class: 'payments',
    severity: 'P2',
    implements: ['A-06'],
    prometheusAlert: 'SalisProviderRoute5xx',
    expression:
      "sum by (route) (rate(http_requests_total{job=\"salis-api\",status_class=\"5xx\",route=~\"/api/v1/(invoices/:id/checkout|webhooks/payments/moyasar/:workshop/:account)\"}[10m])) > 0",
    for: '10m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Card-payment routes are failing (A-06). P1 when it is the Moyasar webhook; counter payments keep working.',
      ar: 'مسارات الدفع بالبطاقة تفشل (A-06). تصبح P1 إذا كان فشل webhoook لـ Moyasar؛ الدفع عند الكاشير يستمر.',
    },
  },
  {
    id: 'zatca-routes-failing',
    class: 'zatca',
    severity: 'P2',
    implements: ['A-06'],
    prometheusAlert: 'SalisZatcaRoute5xx',
    expression:
      "sum(rate(http_requests_total{job=\"salis-api\",status_class=\"5xx\",route=~\"/api/v1/zatca/.*\"}[10m])) > 0",
    for: '10m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'ZATCA routes are returning server errors. The submission queue retries within its backoff; ON_CALL §7.3 is the playbook.',
      ar: 'مسارات هيئة الزكاة والضريبة والجمارك تعيد أخطاء خادم. طابور الإرسال يعيد المحاولة وفق التراجع الزمني؛ الدليل التشغيلي في ON_CALL §7.3.',
    },
  },
  {
    id: 'zatca-deadline-risk',
    class: 'zatca',
    severity: 'P1',
    implements: ['A-14', 'A-15'],
    prometheusAlert: null,
    expression: null,
    for: null,
    watchedBy: 'sql-check',
    responderRole: 'L1 on-call, L3 on a passed deadline',
    summary: {
      en: 'A pending ZATCA submission is within 6 hours of its 24-hour deadline (A-14), or a live unit certificate expires within 30 days (A-15). The app tells the workshop itself; this SQL check tells on-call. Not a metric.',
      ar: 'إرسال معلق لهيئة الزكاة والضريبة والجمارك يبعد أقل من 6 ساعات عن موعده النهائي (A-14)، أو شهادة وحدة نشطة تنتهي خلال 30 يومًا (A-15). يُبلغ التطبيق الورشة بنفسه، وهذا الفحص الدوري بـ SQL يُبلغ المناوب. ليس مقياسًا.',
    },
  },
  {
    id: 'backups-freshness',
    class: 'backups',
    severity: 'P1',
    implements: ['A-17'],
    prometheusAlert: 'SalisBackupFailed',
    expression: 'salis_backup_last_run_success{job="node-exporters"} == 0',
    for: '10m',
    watchedBy: 'textfile',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The last recorded backup run failed or is outside its RPO window (A-17): the RPO is no longer met.',
      ar: 'آخر تشغيل نسخة احتياطية مسجل فشل أو خرج نطاق نقطة الاستعادة (A-17): لم يعد هدف الاستعادة مضمونًا.',
    },
  },
  {
    id: 'backups-stale',
    class: 'backups',
    severity: 'P1',
    implements: ['A-17'],
    prometheusAlert: 'SalisBackupTooOld',
    expression: 'time() - salis_backup_last_success_timestamp_seconds{job="node-exporters"} > salis_backup_rpo_seconds{job="node-exporters"} + 3600',
    for: '10m',
    watchedBy: 'textfile',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The last successful backup is older than its interval plus one hour (A-17). Re-run the backup now.',
      ar: 'آخر نسخة احتياطية ناجحة أقدم من الفاصل زائد ساعة (A-17). أعد تشغيل النسخ الاحتياطي الآن.',
    },
  },
  {
    id: 'api-instance-down',
    class: 'api',
    severity: 'P0',
    implements: ['A-01', 'A-02'],
    prometheusAlert: 'SalisApiInstanceDown',
    expression: 'up{job="salis-api"} == 0',
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call, then L2 incident commander',
    summary: {
      en: 'An API instance stopped answering scrapes (A-02; A-01 when all of them have). If /health answers 200, the scrape token is wrong: /metrics answers 404 to a bad token.',
      ar: 'توقفت نسخة من الواجهة عن الإجابة (A-02؛ و A-01 عند توقفها جميعًا). إذا كان /health يجيب 200 فرمز الالتقاط خاطئ: /metrics يجيب 404 للرمز الخاطئ.',
    },
  },
  {
    /* The two entries below are the monitoring of monitoring: without them,
     * an unconfigured sink reads as "no alerting exists", which is exactly
     * the mistake MVP-26 exists to retire. */
    id: 'api-metrics-scrape-absent',
    class: 'api',
    severity: 'P3',
    implements: [],
    prometheusAlert: 'SalisMetricsScrapeAbsent',
    expression: 'absent(up{job="salis-api"})',
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'The scrape target does not exist: absent paging starts here. The metrics code ships in every build; an absent target means METRICS_TOKEN is unset on the API host, not that metrics code is missing.',
      ar: 'هدف الالتقاط غير موجود: من هنا يبدأ غياب التنبيه. شيفرة القياسات موجودة في كل بناء؛ غياب الهدف يعني أن METRICS_TOKEN غير مضبوط على خادم الواجهة، لا أن الشيفرة معدومة.',
    },
  },
  {
    id: 'api-paging-delivery-failing',
    class: 'api',
    severity: 'P1',
    implements: [],
    prometheusAlert: 'SalisPagingDeliveryFailing',
    expression: 'sum(rate(alertmanager_notifications_failed_total{integration!~".*(retries|blackhole)"}[5m])) > 0',
    for: '5m',
    watchedBy: 'metrics',
    responderRole: 'L1 on-call',
    summary: {
      en: 'Alertmanager failed to deliver notifications to a sink: alerts are firing but not reaching anyone. Fix the sink, not the metrics.',
      ar: 'فشل Alertmanager في تسليم التنبيهات إلى وجهة: التنبيات تعمل لكنها لا تصل إلى أحد. أصلح الوجهة لا القياسات.',
    },
  },
]

/** The seven classes the brief requires, each with at least one entry —
 *  pinned by a test so a surface cannot quietly drop out of monitoring. */
export const REQUIRED_CLASSES: readonly ObservabilityClass[] = [
  'api',
  'auth',
  'jobs',
  'payments',
  'zatca',
  'backups',
  'db',
]

export function alertsByClass(cls: ObservabilityClass): readonly CatalogueAlert[] {
  return ALERT_CATALOGUE.filter((a) => a.class === cls)
}

export function catalogueAlert(id: string): CatalogueAlert {
  const found = ALERT_CATALOGUE.find((a) => a.id === id)
  if (!found) {
    throw new Error(
      `Unknown alert id "${id}". The catalogue is server/src/ops/monitoring/catalogue.ts; ids there are the only ids a drill accepts.`,
    )
  }
  return found
}
