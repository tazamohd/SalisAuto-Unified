(() => {
  'use strict';

  const base = window.SALIS_BASELINE;
  const statuses = ['DONE', 'NEEDS OWNERSHIP FIX', 'MVP GAP', 'EXTERNAL DEPENDENCY', 'POST-MVP', 'FUTURE', 'UNKNOWN / TENTATIVE'];
  const sharedModules = [
    ['Mini ERP', 'ERP / نظام تخطيط موارد المنشأة', 'Unknown / غير معروف'],
    ['CRM', 'CRM / إدارة علاقات العملاء', 'CAP-CRM'],
    ['HR', 'HR / الموارد البشرية', 'CAP-HR'],
    ['Accounting', 'Accounting / المحاسبة', 'CAP-ACCOUNTING'],
    ['Sales', 'Sales / المبيعات', 'Unknown / غير معروف'],
    ['Marketing Hub', 'Marketing / مركز التسويق', 'Unknown / غير معروف'],
    ['AI', 'AI / الذكاء الاصطناعي', 'CAP-AI'],
    ['Customer Service', 'Customer service / خدمة العملاء', 'Unknown / غير معروف'],
    ['Administration', 'Administration / الإدارة', 'CAP-PLATFORM'],
    ['BI & Analytics', 'BI & Analytics / ذكاء الأعمال والتحليلات', 'CAP-REPORTING'],
    ['Procurement', 'Procurement / المشتريات', 'CAP-PROCUREMENT'],
    ['Inventory', 'Inventory / المخزون', 'CAP-INVENTORY'],
  ];
  const saved = readStore();
  const state = {
    edits: saved.edits ?? {},
    customRows: saved.customRows ?? makeScopeRows(),
    decisions: saved.decisions ?? [],
    page: 0,
    pageSize: 30,
    view: 'overview',
  };
  let rowIndex = new Map();

  function readStore() {
    try { return JSON.parse(localStorage.getItem('salis-delivery-control-v1') || '{}'); }
    catch { return {}; }
  }

  function persist() {
    localStorage.setItem('salis-delivery-control-v1', JSON.stringify({ edits: state.edits, customRows: state.customRows, decisions: state.decisions }));
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function normalize(value) { return String(value ?? '').trim().toLowerCase(); }
  function val(id) { return document.getElementById(id); }

  function asRows() {
    const source = base.matrix.map((row) => ({ ...row, custom: false }));
    const custom = state.customRows.map((row) => ({ ...row, custom: true }));
    rowIndex = new Map([...source, ...custom].map((row) => [row.screenId, row]));
    return [...source, ...custom];
  }

  function editOf(row) { return state.edits[row.screenId] ?? {}; }
  function currentStatus(row) { return editOf(row).status || row.deliveryClassification || 'UNKNOWN / TENTATIVE'; }
  function currentOwner(row) { return editOf(row).owner ?? 'Unknown / غير معروف'; }
  function currentSprint(row) { return editOf(row).sprint || row.sprint || ''; }
  function currentDependency(row) {
    const explicit = editOf(row).dependency;
    if (explicit) return explicit;
    if (currentStatus(row) === 'EXTERNAL DEPENDENCY') return 'external';
    return 'unknown';
  }
  function itemTitle(row) { return editOf(row).label || row.screenId; }
  function itemEvidence(row) { return editOf(row).evidence || row.evidence || 'Unknown — no evidence link recorded'; }
  function allModules() { return [...new Set(asRows().map((row) => row.module).filter(Boolean))].sort(); }

  function setDateFields() {
    val('matrix-date').textContent = base.snapshot.matrixGeneratedAt || 'Unknown';
    val('gates-date').textContent = String(base.snapshot.gatesGeneratedAt || 'Unknown').slice(0, 10);
    val('footer-date').textContent = `${base.snapshot.extractedAt} · source commit ${base.snapshot.repositoryHeadAtCapture}`;
    val('snapshot-badge').textContent = `SNAPSHOT ${base.snapshot.extractedAt} / لقطة ${base.snapshot.extractedAt}`;
  }

  function showView(view) {
    state.view = view;
    document.querySelectorAll('.view').forEach((element) => element.classList.toggle('active', element.id === `view-${view}`));
    document.querySelectorAll('.nav-item').forEach((element) => element.classList.toggle('active', element.dataset.view === view));
    const active = document.querySelector(`.nav-item[data-view="${view}"] span:last-child`);
    val('view-crumb').textContent = active?.textContent || 'Overview / نظرة عامة';
    if (view === 'matrix') renderMatrix();
    if (view === 'overview') renderOverview();
    if (view === 'scope') renderScope();
    if (view === 'delivery') renderDelivery();
    if (view === 'evidence') renderEvidence();
    if (view === 'blockers') renderBlockers();
    if (view === 'decisions') renderDecisions();
    if (view === 'generator') renderGenerator();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function makeScopeRows() {
    const definitions = [
      ['SCOPE-FLEET-CONTRACTS', 'Company-to-garage maintenance contracts', 'fleet', 'CAP-FLEET', 'MVP', 'Unknown — confirm code and evidence', 'Fleet', 'MVP current scope: contract relationship and maintenance servicing only; do not infer full fleet operations.'],
      ['SCOPE-FLEET-MEMBERSHIPS', 'Company memberships and employee eligibility', 'fleet', 'CAP-FLEET', 'MVP', 'Unknown — confirm code and evidence', 'Fleet', 'Confirm membership rules, eligible employee association, and garage benefit evidence.'],
      ['SCOPE-FLEET-RESPONSIBILITY', 'Payer, driver, owner, and authorization roles', 'fleet', 'CAP-FLEET', 'MVP', 'Unknown — confirm code and evidence', 'Fleet', 'Owner direction includes varied company vehicle situations; detailed mapping remains unknown.'],
      ['SCOPE-INSURANCE-BASIC', 'Basic insurance fields and garage-facing workflow', 'insurance', 'CAP-INSURANCE', 'MVP', 'Unknown — confirm code and evidence', 'Insurance', 'Current basic scope only; no full insurer portal or unverified authority integration is assumed.'],
      ['SCOPE-CLIENT-APP', 'Client app core service journey', 'portalcustomer', 'CAP-CUSTOMERAPP', 'MVP', 'Unknown — map frozen journey rows', 'Client App', 'Journey slice is documented in the dated MVP freeze; current run evidence is not confirmed.'],
      ['SCOPE-MINI-ERP', 'Shared Mini ERP foundation', 'admin', 'CAP-PLATFORM', 'MVP', 'Unknown — confirm module boundary', 'Shared Modules', 'Shared-module requirement from owner direction; exact current implementation evidence is not mapped here.'],
      ['SCOPE-SALES', 'Shared Sales module', 'network', 'CAP-SALES', 'MVP', 'Unknown — confirm module boundary', 'Shared Modules', 'Shared-module requirement from owner direction; exact current implementation evidence is not mapped here.'],
      ['SCOPE-MARKETING-HUB', 'Shared Marketing Hub', 'crm', 'CAP-MARKETING', 'MVP', 'Unknown — confirm module boundary', 'Shared Modules', 'Shared-module requirement from owner direction; exact current implementation evidence is not mapped here.'],
      ['SCOPE-CUSTOMER-SERVICE', 'Shared Customer Service module', 'callcenter', 'CAP-CUSTOMER-SERVICE', 'MVP', 'Unknown — confirm module boundary', 'Shared Modules', 'Shared-module requirement from owner direction; exact current implementation evidence is not mapped here.'],
      ['SCOPE-STANDALONE-MECHANICS', 'Standalone Mechanics/Technicians marketplace', 'technicians', 'CAP-MECHANICS-MARKETPLACE', 'FUTURE', 'Owner direction', 'Post-MVP', 'Explicitly future. Garage-scoped technicians remain in the MVP.'],
      ['SCOPE-RENTAL', 'Rental system and marketplace', 'vehicles', 'CAP-RENTAL', 'FUTURE', 'Owner direction', 'Post-MVP', 'Explicitly future.'],
    ];
    return definitions.map(([screenId, label, module, capability, scopeClass, evidence, group, notes]) => ({
      screenId, capability, module, surface: 'scope-tracker', currentDomain: group, repoStatus: 'UNVERIFIED', dataBacked: 'unknown',
      deliveryClassification: scopeClass === 'FUTURE' ? 'FUTURE' : 'UNKNOWN / TENTATIVE', mvpPriority: 'P1', scopeClass, slice: 'OWNER_SCOPE',
      sliceScope: scopeClass, journeys: '', accountabilityDomain: group, accountabilityOwner: '-', evidence, notes, label,
      status: scopeClass === 'FUTURE' ? 'FUTURE' : 'UNKNOWN / TENTATIVE', sprint: scopeClass === 'FUTURE' ? 'Future' : '',
      dependency: 'unknown', tentative: true,
    }));
  }

  function populateFilters() {
    const modules = allModules();
    val('filter-module').innerHTML = '<option value="">All modules / كل الوحدات</option>' + modules.map((module) => `<option>${escapeHtml(module)}</option>`).join('');
    val('filter-role').innerHTML = '<option value="">All roles / كل الأدوار</option><option value="__unknown">Unknown or unmapped / غير معروف أو غير مرتبط</option>' + base.roles.map((role) => `<option>${escapeHtml(role)}</option>`).join('');
    val('filter-status').innerHTML = '<option value="">All statuses / كل الحالات</option>' + statuses.map((status) => `<option>${escapeHtml(status)}</option>`).join('');
  }

  function roleMatches(row, role) {
    if (!role) return true;
    const moduleGrants = base.permissions[row.module];
    if (role === '__unknown') return !moduleGrants || !Object.hasOwn(moduleGrants, role) || Object.values(moduleGrants).every((grant) => !grant);
    if (!moduleGrants || !Object.hasOwn(moduleGrants, role)) return false;
    return Boolean(moduleGrants[role]);
  }

  function rowsForMatrix() {
    const query = normalize(val('matrix-search').value);
    const module = val('filter-module').value;
    const role = val('filter-role').value;
    const sprint = val('filter-sprint').value;
    const status = val('filter-status').value;
    const dependency = val('filter-dependency').value;
    return asRows().filter((row) => {
      const text = [row.screenId, row.capability, row.route, row.module, row.currentDomain, row.evidence, row.notes, itemTitle(row)].join(' ').toLowerCase();
      return (!query || text.includes(query)) && (!module || row.module === module) && roleMatches(row, role) &&
        (!sprint || (sprint === '__unassigned' ? !currentSprint(row) : currentSprint(row) === sprint)) &&
        (!status || currentStatus(row) === status) && (!dependency || currentDependency(row) === dependency);
    });
  }

  function statusBadge(status) {
    const orange = ['MVP GAP', 'EXTERNAL DEPENDENCY', 'UNKNOWN / TENTATIVE', 'NEEDS OWNERSHIP FIX'].includes(status);
    return `<span class="table-badge${orange ? ' orange' : ''}">${escapeHtml(status)}</span>`;
  }

  function renderMatrix() {
    const filtered = rowsForMatrix();
    const pages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    state.page = Math.min(state.page, pages - 1);
    const visible = filtered.slice(state.page * state.pageSize, (state.page + 1) * state.pageSize);
    val('matrix-summary').textContent = `${filtered.length.toLocaleString()} of ${asRows().length.toLocaleString()} rows · source snapshot ${base.snapshot.matrixGeneratedAt} · Unknown role access remains unassigned / ${filtered.length.toLocaleString()} من ${asRows().length.toLocaleString()} صفاً · لقطة ${base.snapshot.matrixGeneratedAt} · وصول الدور غير المرتبط يظل غير معين`;
    val('matrix-body').innerHTML = visible.map((row) => {
      const grants = base.permissions[row.module]?.[val('filter-role').value] ?? '';
      const role = val('filter-role').value && val('filter-role').value !== '__unknown' ? `${val('filter-role').value}: ${grants || 'no grant recorded'}` : 'See role filter / راجع تصفية الأدوار';
      const evidence = editOf(row).evidence || row.evidence || 'Unknown / غير معروف';
      return `<tr><td><strong title="${escapeHtml(itemTitle(row))}">${escapeHtml(itemTitle(row))}</strong><small>${escapeHtml(row.route || row.capability)}${row.custom ? ' · tentative owner-scope row / بند نطاق مبدئي' : ''}</small></td><td>${escapeHtml(row.module || 'Unknown')}<small>${escapeHtml(row.capability || '')}</small></td><td>${escapeHtml(row.scopeClass || 'Unknown')}<small>${escapeHtml(row.slice || '')}</small></td><td>${escapeHtml(role)}</td><td>${escapeHtml(currentSprint(row) || 'Unassigned / غير معين')}</td><td>${statusBadge(currentStatus(row))}</td><td>${escapeHtml(currentOwner(row))}</td><td title="${escapeHtml(evidence)}"><small>${escapeHtml(evidence)}</small></td><td><button class="edit-row" data-edit="${escapeHtml(row.screenId)}">Edit / تعديل</button></td></tr>`;
    }).join('');
    val('matrix-empty').classList.toggle('hidden', filtered.length !== 0);
    val('matrix-page-label').textContent = `${filtered.length ? state.page * state.pageSize + 1 : 0}–${Math.min((state.page + 1) * state.pageSize, filtered.length)} / ${filtered.length} · Page ${state.page + 1} of ${pages} / الصفحة ${state.page + 1} من ${pages}`;
    val('page-prev').disabled = state.page === 0;
    val('page-next').disabled = state.page >= pages - 1;
    document.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => openEditor(button.dataset.edit)));
  }

  function countStatus(status) { return asRows().filter((row) => currentStatus(row) === status).length; }

  function renderOverview() {
    const total = asRows().length;
    const open = countStatus('MVP GAP') + countStatus('NEEDS OWNERSHIP FIX');
    const unclassified = countStatus('UNKNOWN / TENTATIVE');
    const gates = base.releaseGates.summary;
    const metricData = [
      ['Capability records', total, `Source matrix: ${base.matrix.length} · plus ${state.customRows.length} scope trackers`, '▦', false],
      ['Owner review needed', countStatus('NEEDS OWNERSHIP FIX'), 'Registry-derived, from dated snapshot', '↗', true],
      ['MVP gaps in source', countStatus('MVP GAP'), 'Not a current test result', '!', true],
      ['Release gates', `${gates.PASS} / ${base.releaseGates.gates.length}`, `${gates.FAIL} fail · ${gates.UNCHECKABLE} uncheckable`, '◷', true],
    ];
    val('metric-grid').innerHTML = metricData.map(([label, value, foot, icon, orange]) => `<article class="metric-card"><div class="metric-top"><span>${escapeHtml(label)} / <span lang="ar" dir="rtl">${label === 'Capability records' ? 'سجلات القدرات' : label === 'Owner review needed' ? 'تحتاج مراجعة المالك' : label === 'MVP gaps in source' ? 'فجوات في المصدر' : 'بوابات الإصدار'}</span></span><span class="metric-icon${orange ? ' orange' : ''}">${icon}</span></div><div class="metric-value">${escapeHtml(value)}</div><div class="metric-foot">${escapeHtml(foot)}</div></article>`).join('');
    val('scope-guardrails').innerHTML = [
      ['Core focus', 'Garage + Spare Parts v1 + the client app for the first six months. / نظام الورش وقطع الغيار وتطبيق العميل خلال الأشهر الستة الأولى.'],
      ['Current boundary', 'Fleet and Insurance stay basic and current-scope only. / يظل الأسطول والتأمين ضمن الأساسيات الحالية فقط.'],
      ['Future boundary', 'Standalone technician marketplace and Rental stay FUTURE. / يبقى سوق الفنيين المستقل والتأجير ضمن المستقبل.'],
      ['Unknowns', `${unclassified} rows are still explicitly unknown or tentative. / ${unclassified} صفوف معلّمة كمجهولة أو مبدئية.`],
    ].map(([title, text]) => `<div class="focus-item"><span class="focus-check">✓</span><div><strong>${escapeHtml(title)}</strong><span>${escapeHtml(text)}</span></div></div>`).join('');
    const keyTasks = prioritizedTasks().slice(0, 3);
    val('priority-preview').innerHTML = keyTasks.map((task, index) => `<div class="priority-row"><span class="priority-number">0${index + 1}</span><div><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.reason)}</span></div></div>`).join('') || '<p>No prioritized items. / لا توجد عناصر مرتبة حالياً.</p>';
    val('blocker-count-pill').textContent = `${base.blockers.open ?? 'Unknown'} repo blocker(s) · date ${String(base.blockers.generatedAt || '').slice(0, 10)} / عائق من المستودع`;
    const entries = [...seedDecisions().slice(0, 2), ...state.decisions].slice(-3).reverse();
    val('recent-decisions').innerHTML = entries.map((item) => `<div class="recent-row"><span>${escapeHtml(item.date)}</span><strong>${escapeHtml(item.title)}</strong><time>${escapeHtml(item.status)}</time></div>`).join('');
  }

  function renderScope() {
    const cards = [
      { id: 'garage', title: 'Garage Management System / نظام إدارة الورش', subtitle: 'MVP core / جوهر المنتج الأولي', filter: (row) => ['CAP-WORKSHOP', 'CAP-VEHICLES', 'CAP-CUSTOMERS', 'CAP-IDENTITY'].includes(row.capability) || ['appointments', 'jobcards', 'estimates', 'vehicles', 'customers', 'invoices', 'payments'].includes(row.module), text: 'Workshop intake, jobs, estimates, customers, vehicles, and delivery work are represented by repository rows. Read the frozen journey and gate evidence before accepting readiness.', ar: 'تشمل صفوف المستودع الاستقبال وأوامر العمل والتقديرات والعملاء والمركبات والتسليم. راجع الرحلات المجمدة وأدلة البوابات قبل اعتماد الجاهزية.' },
      { id: 'parts', title: 'Spare Parts v1 / قطع الغيار الإصدار الأول', subtitle: 'MVP core / جوهر المنتج الأولي', filter: (row) => ['CAP-INVENTORY', 'CAP-PROCUREMENT'].includes(row.capability) || ['inventory', 'procurement', 'portalsupplier', 'network'].includes(row.module), text: 'Stock, procurement, supplier and parts-network rows come from the screen matrix. v1 boundary details should be confirmed against the owner scope.', ar: 'تأتي صفوف المخزون والمشتريات والموردين وشبكة القطع من مصفوفة الشاشات؛ ينبغي تأكيد تفاصيل الإصدار الأول مقابل نطاق المالك.' },
      { id: 'fleet', title: 'Fleet basic / الأسطول الأساسي', subtitle: 'Current scope · limited / نطاق حالي محدود', filter: (row) => row.screenId.startsWith('SCOPE-FLEET-'), text: 'Company-to-garage contracts and memberships are current-scope. Implementation mapping and acceptance evidence are unknown in this snapshot.', ar: 'عقود الشركات مع الورش والعضويات ضمن النطاق الحالي؛ ربط التنفيذ وأدلة القبول غير معروفين في هذه اللقطة.' },
      { id: 'tech', title: 'Garage-scoped technicians / الفنيون ضمن الورشة', subtitle: 'MVP support / دعم المنتج الأولي', filter: (row) => row.capability === 'CAP-HR' && (row.slice === 'MINIMUM_MECHANICS' || row.scopeClass === 'MVP') || ['technicians', 'timeclock', 'portaltech'].includes(row.module), text: 'Profile, assignment, scheduling and job execution are in garage scope. Standalone marketplace work is tracked separately as FUTURE.', ar: 'الملف والتعيين والجدولة وتنفيذ العمل ضمن نطاق الورشة؛ ويسجل السوق المستقل كمستقبل.' },
      { id: 'insurance', title: 'Insurance basic / التأمين الأساسي', subtitle: 'Current scope · limited / نطاق حالي محدود', filter: (row) => row.screenId === 'SCOPE-INSURANCE-BASIC' || row.capability.includes('INSURANCE') || row.module === 'insurance', text: 'Keep current scope basic and garage-facing. Provider integration and broader insurer workflows require verified evidence and approvals.', ar: 'يبقى النطاق الحالي أساسياً وموجهاً للورش؛ تتطلب تكاملات المزودين وسير عمل شركات التأمين أدلة وموافقات موثقة.' },
      { id: 'future', title: 'Future verticals / القطاعات المستقبلية', subtitle: 'Explicitly held out / خارج النطاق الحالي', filter: (row) => row.screenId === 'SCOPE-STANDALONE-MECHANICS' || row.screenId === 'SCOPE-RENTAL' || row.deliveryClassification === 'FUTURE', text: 'Standalone Mechanics/Technicians marketplace and Rental are FUTURE; no launch date is set.', ar: 'سوق الفنيين المستقل ونظام التأجير مستقبليان؛ ولم يحدد تاريخ إطلاق.' },
    ];
    val('scope-card-grid').innerHTML = cards.map((card) => {
      const rows = asRows().filter(card.filter);
      const count = rows.length;
      const status = rows.length ? `${new Set(rows.map(currentStatus)).size} working statuses` : 'Unknown coverage';
      return `<article class="scope-card"><div class="scope-card-top"><div><p class="eyebrow">${escapeHtml(card.subtitle)}</p><h2>${escapeHtml(card.title)}</h2></div><span class="pill ${card.id === 'future' ? 'pill-orange' : 'pill-blue'}">${card.id === 'future' ? 'FUTURE' : 'BASELINE'}</span></div><p>${escapeHtml(card.text)}<br><span lang="ar" dir="rtl">${escapeHtml(card.ar)}</span></p><div class="scope-count">${count || 'Unknown'}<small> rows · ${escapeHtml(status)} / صفوف · ${escapeHtml(status)}</small></div><button class="card-link" data-scope-filter="${card.id}">Review related rows / مراجعة الصفوف المرتبطة <span>→</span></button></article>`;
    }).join('');
    val('scope-card-grid').querySelectorAll('[data-scope-filter]').forEach((button) => button.addEventListener('click', () => {
      const filters = {
        garage: 'CAP-WORKSHOP', parts: 'CAP-INVENTORY', fleet: 'fleet', tech: 'CAP-HR', insurance: 'insurance', future: 'FUTURE',
      };
      showView('matrix');
      if (button.dataset.scopeFilter === 'future') val('filter-status').value = 'FUTURE';
      else val('filter-module').value = filters[button.dataset.scopeFilter] === 'fleet' ? '' : filters[button.dataset.scopeFilter] === 'insurance' ? 'insurance' : '';
      val('matrix-search').value = button.dataset.scopeFilter === 'fleet' ? 'SCOPE-FLEET' : button.dataset.scopeFilter === 'tech' ? 'technician' : button.dataset.scopeFilter === 'garage' ? 'CAP-WORKSHOP' : button.dataset.scopeFilter === 'parts' ? 'CAP-INVENTORY' : button.dataset.scopeFilter === 'insurance' ? 'insurance' : '';
      renderMatrix();
    }));
    val('shared-modules').innerHTML = sharedModules.map(([name, bilingual, capability]) => {
      const rows = asRows().filter((row) => row.capability === capability || row.module === name.toLowerCase());
      const label = rows.length ? `${rows.length} rows / ${rows.length} صف` : 'Unknown mapping / الربط غير معروف';
      return `<button class="shared-module" data-shared-module="${escapeHtml(name)}"><span class="module-mark">◈</span><span>${escapeHtml(bilingual)}<small>${escapeHtml(label)}</small></span></button>`;
    }).join('');
    val('shared-modules').querySelectorAll('[data-shared-module]').forEach((button) => button.addEventListener('click', () => {
      showView('matrix'); val('matrix-search').value = button.dataset.sharedModule; renderMatrix();
    }));
  }

  function renderDelivery() {
    const sessions = [
      ['Sprint 0', 'Decision, source-of-truth, and release-evidence setup. / حسم القرارات ومصدر الحقيقة وأدلة الإصدار.'],
      ['Sprint 1', 'Garage + Spare Parts v1 scope closure and top MVP gaps. / إغلاق نطاق الورش وقطع الغيار ومعالجة أهم الفجوات.'],
      ['Sprint 2', 'Client app journey and garage-scoped technician acceptance. / رحلة تطبيق العميل وقبول قدرات الفنيين ضمن الورشة.'],
      ['Sprint 3', 'Company-to-garage contracts and memberships; confirm current implementation. / عقود الشركات والعضويات مع تأكيد التنفيذ الحالي.'],
      ['Sprint 4', 'Remaining ownership, dependencies, and evidence capture. / بقية الملكيات والاعتمادات وتسجيل الأدلة.'],
      ['Post-MVP / Future', 'Keep excluded or future work outside current MVP acceptance. / إبقاء الأعمال المؤجلة والمستقبلية خارج قبول المنتج الحالي.'],
    ];
    val('session-grid').innerHTML = sessions.map(([name, text]) => {
      const rows = asRows().filter((row) => currentSprint(row) === name || (name === 'Post-MVP / Future' && ['POST-MVP', 'FUTURE'].includes(currentStatus(row))));
      const count = rows.length;
      return `<article class="session-card"><div class="session-card-head"><strong>${escapeHtml(name)}</strong><span class="session-count">${count}</span></div><p>${escapeHtml(text)}</p><button class="card-link" data-session="${escapeHtml(name)}">Assign or review / تعيين أو مراجعة <span>→</span></button></article>`;
    }).join('');
    val('session-grid').querySelectorAll('[data-session]').forEach((button) => button.addEventListener('click', () => {
      showView('matrix');
      if (button.dataset.session === 'Post-MVP / Future') val('filter-status').value = '';
      else val('filter-sprint').value = button.dataset.session;
      renderMatrix();
    }));
    const groups = new Map();
    asRows().forEach((row) => { const key = currentSprint(row) || 'Unassigned / غير معين'; groups.set(key, (groups.get(key) || 0) + 1); });
    const max = Math.max(...groups.values(), 1);
    val('session-breakdown').innerHTML = [...groups.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([label, count]) => `<div class="session-line"><span>${escapeHtml(label)}</span><div class="progress-track"><div class="progress-fill${label.includes('Unassigned') ? ' orange' : ''}" style="width:${Math.round(count / max * 100)}%"></div></div><b>${count}</b></div>`).join('');
  }

  function renderEvidence() {
    const counts = base.releaseGates.summary;
    val('evidence-summary').innerHTML = [['PASS', counts.PASS], ['FAIL', counts.FAIL], ['UNCHECKABLE', counts.UNCHECKABLE], ['Certification', base.releaseGates.certifiable ? 'YES' : 'NO']].map(([label, count]) => `<div class="evidence-count"><strong>${escapeHtml(count)}</strong><span>${escapeHtml(label)} / ${label === 'PASS' ? 'ناجح' : label === 'FAIL' ? 'فاشل' : label === 'UNCHECKABLE' ? 'غير قابل للفحص' : 'الشهادة'}</span></div>`).join('');
    val('gate-list').innerHTML = base.releaseGates.gates.map((gate) => `<article class="gate-row"><span class="gate-id">${escapeHtml(gate.id)}</span><strong>${escapeHtml(gate.title)}</strong>${statusBadge(gate.status)}<span class="gate-evidence">${escapeHtml(gate.evidence)}</span></article>`).join('');
    const items = [
      ['CI run', 'Unknown in this dashboard snapshot. No current CI workflow run was matched to the checkout. / هذه اللقطة لا تحتوي على فحص CI مطابق لنسخة العمل الحالية.', 'evidence/RELEASE_GATES.json', 'Gate file records no live CI run. / ملف البوابات لا يسجل فحص CI مباشراً.'],
      ['E2E / golden paths', 'UNCHECKABLE in the 27 Oct gate snapshot because the recorded golden-path result belongs to a different commit. Older evidence has inconsistent 19/23 and 23/23 figures. / غير قابل للفحص في لقطة ٢٧ أكتوبر؛ الفحص المسجل لنسخة مختلفة، وتختلف الأدلة الأقدم بين ١٩/٢٣ و٢٣/٢٣.', 'evidence/GOLDEN_PATH_EVIDENCE_AUDIT.md', 'Re-run app golden paths on the selected clean checkout. / أعد فحص المسارات الذهبية على نسخة نظيفة محددة.'],
      ['Production build', 'Not run in the 5 Oct baseline session; no current build artifact is attached here. / لم يعمل في جلسة خط الأساس ٥ أكتوبر ولا يوجد هنا أثر بناء حالي.', 'evidence/BASELINE_EVIDENCE.md', 'A current production-build run is needed. / يلزم فحص بناء إنتاجي حالي.'],
      ['App + server tests', 'Not current evidence. The 5 Oct note records 5,462 app tests passing and 8 server failures caused by missing pg_dump; the 27 Oct gate snapshot says the server suite did not run because PostgreSQL was unreachable. / ليست أدلة حالية؛ سجّلت ملاحظة ٥ أكتوبر نجاح ٥٤٦٢ اختبار تطبيق و٨ إخفاقات خادم بسبب pg_dump، بينما تقول لقطة ٢٧ أكتوبر إن قاعدة البيانات لم تتصل.', 'evidence/BASELINE_EVIDENCE.md', 'Re-run against the chosen baseline and available database. / أعد الفحص على خط أساس محدد وقاعدة بيانات متاحة.'],
      ['Migration and registry checks', 'Dated PASS in the 5 Oct note; not promoted to a current checkout pass. / نجاح مؤرخ في ملاحظة ٥ أكتوبر ولا يحتسب نجاحاً حالياً.', 'evidence/BASELINE_EVIDENCE.md', 'Refresh after source branch and baseline are resolved. / حدّث بعد حسم الفرع وخط الأساس.'],
    ];
    val('evidence-ledger').innerHTML = items.map(([title, detail, href, action]) => `<div class="evidence-line"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(detail)}<br><b>${escapeHtml(action)}</b></span><a href="${href}" target="_blank" rel="noreferrer">Source / المصدر ↗</a></div>`).join('');
    const sourceDocs = [
      ['MVP scope freeze', 'evidence/MVP_FREEZE.md', 'Scope boundary and owner sign-off / حدود النطاق واعتماد المالك'],
      ['Capability matrix', 'evidence/MVP_CAPABILITY_MATRIX.md', 'Status counts and scope slices / أعداد الحالات وشرائح النطاق'],
      ['Machine-readable matrix', 'evidence/MVP_CAPABILITY_MATRIX.csv', 'Repository-derived capability rows / صفوف القدرات المشتقة من المستودع'],
      ['Release gates', 'evidence/RELEASE_GATES.json', 'Gate status and source notes / حالات البوابات وملاحظات المصدر'],
      ['Blockers', 'evidence/BLOCKERS.json', 'Repository blocker ledger / سجل عوائق المستودع'],
      ['MVP blockers', 'evidence/MVP_BLOCKERS.json', 'MVP baseline blocker ledger / سجل عوائق خط الأساس'],
      ['MVP gaps', 'evidence/MVP_GAPS.json', 'Gap status and closure evidence / حالات الفجوات وأدلة إغلاقها'],
      ['Decision register', 'evidence/DECISIONS.md', 'Open business decisions / قرارات العمل المفتوحة'],
      ['Screen registry', 'evidence/MASTER_REGISTRY.json', 'Repository screen registry / سجل الشاشات'],
      ['Sprint task prompts', 'evidence/SPRINT_0_9_TASK_COMMANDS_PROMPTS_MODELS.md', 'Planning sessions and work guidance / جلسات التخطيط وإرشادات العمل'],
    ];
    val('source-link-grid').innerHTML = sourceDocs.map(([label, href, detail]) => `<a class="source-link" href="${href}" target="_blank" rel="noreferrer"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail)}</span><i>↗</i></a>`).join('');
  }

  function renderBlockers() {
    const groups = [
      ['Repository blockers', base.blockers.generatedAt, base.blockers.blockers || [], (item) => `${item.title} — ${item.detail || ''}`, 'evidence/BLOCKERS.json'],
      ['MVP blockers', base.mvpBlockers.generatedAt, base.mvpBlockers.blockers || [], (item) => `${item.title} — ${item.recommendation || item.evidence || ''}`, 'evidence/MVP_BLOCKERS.json'],
      ['Release gates requiring action', base.releaseGates.generatedAt, base.releaseGates.gates.filter((item) => item.status !== 'PASS'), (item) => `${item.title} — ${item.evidence}`, 'evidence/RELEASE_GATES.json'],
      ['MVP gaps', base.mvpGaps.generatedAt, (base.mvpGaps.gaps || []).filter((item) => item.status !== 'CLOSED'), (item) => `${item.title} — ${item.closes || item.detail || ''}`, 'evidence/MVP_GAPS.json'],
    ];
    const allCount = groups.reduce((total, [, , rows]) => total + rows.length, 0);
    val('blocker-total').textContent = `${allCount} open/review records across dated ledgers / ${allCount} بنداً عبر سجلات مؤرخة`;
    val('blocker-groups').innerHTML = groups.map(([title, date, rows, description, source]) => `<article class="blocker-group"><div class="blocker-group-head"><h2>${escapeHtml(title)}</h2><span class="pill ${rows.length ? 'pill-orange' : 'pill-blue'}">${rows.length} · ${escapeHtml(String(date || 'Unknown').slice(0, 10))}</span></div>${rows.slice(0, 12).map((item) => `<div class="blocker-item"><strong>${escapeHtml(item.id || item.severity || 'REVIEW')}</strong><span><b>${escapeHtml(item.title || title)}</b><br>${escapeHtml(description(item))}</span><span class="blocker-meta">${escapeHtml(item.severity || item.status || 'Review')}<a href="${source}" target="_blank" rel="noreferrer">Evidence ↗</a></span></div>`).join('') || '<p>No open rows in this source snapshot. / لا توجد بنود مفتوحة في لقطة المصدر هذه.</p>'}<a href="${source}" target="_blank" rel="noreferrer">Open source ledger / فتح سجل المصدر ↗</a></article>`).join('');
  }

  function seedDecisions() {
    return [
      { date: '2026-10-23', title: 'MVP scope freeze does not certify release readiness', area: 'Scope', status: 'PENDING OWNER SIGN-OFF', detail: 'Repository scope note states owner approval remains pending; this dashboard treats it as a working scope baseline only.', owner: 'Unknown / غير معروف' },
      { date: '2026-10-15', title: 'First six months focus on Garage + Spare Parts v1 + client app', area: 'Scope', status: 'OWNER DIRECTION', detail: 'Fleet and Insurance remain basic/current scope; standalone Mechanics/Technicians marketplace and Rental are future.', owner: 'Owner direction' },
      { date: '2026-10-15', title: 'Shared modules are tenant-wide capabilities', area: 'Scope', status: 'OWNER DIRECTION', detail: 'Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI/Analytics, Procurement, and Inventory.', owner: 'Owner direction' },
    ];
  }

  function renderDecisions() {
    const entries = [...seedDecisions(), ...state.decisions].sort((a, b) => b.date.localeCompare(a.date));
    val('decision-list').innerHTML = entries.map((item) => `<article class="decision-card"><time>${escapeHtml(item.date)}</time><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.detail)}</p><p><b>Owner / المالك:</b> ${escapeHtml(item.owner || 'Unknown / غير معروف')} · <b>Area / المجال:</b> ${escapeHtml(item.area)}</p></div><span class="decision-state table-badge${item.status === 'TENTATIVE' || item.status.includes('PENDING') || item.status.includes('OPEN') ? ' orange' : ''}">${escapeHtml(item.status)}</span></article>`).join('');
  }

  function priorityValue(row) {
    const status = currentStatus(row);
    const priority = row.mvpPriority || 'P9';
    const sourceOrder = { P0: 0, P1: 1, P2: 2, P3: 3, P9: 9 }[priority] ?? 8;
    const statusOrder = { 'MVP GAP': 0, 'NEEDS OWNERSHIP FIX': 1, 'EXTERNAL DEPENDENCY': 2, 'UNKNOWN / TENTATIVE': 3, 'DONE': 6, 'POST-MVP': 7, 'FUTURE': 8 }[status] ?? 9;
    return sourceOrder * 10 + statusOrder;
  }

  function prioritizedTasks() {
    const rows = asRows().filter((row) => ['MVP GAP', 'NEEDS OWNERSHIP FIX', 'EXTERNAL DEPENDENCY', 'UNKNOWN / TENTATIVE'].includes(currentStatus(row)) && row.scopeClass !== 'FULL' && row.scopeClass !== 'REFERENCE');
    const gates = base.releaseGates.gates.filter((gate) => gate.status !== 'PASS');
    const gateTasks = gates.slice(0, 4).map((gate) => ({
      title: `Resolve ${gate.id}: ${gate.title}`,
      reason: `Status ${gate.status}; current action is to follow the source note, not infer a pass.`,
      priority: gate.status === 'FAIL' ? 0 : 1,
      source: 'project-control/RELEASE_GATES.json',
      id: gate.id,
    }));
    const capabilityTasks = rows.sort((a, b) => priorityValue(a) - priorityValue(b)).slice(0, 12).map((row) => ({
      title: `${itemTitle(row)} · ${row.capability || 'unmapped'}`,
      reason: `${currentStatus(row)} · ${row.mvpPriority || 'priority unknown'} · owner ${currentOwner(row)} · evidence ${itemEvidence(row)}`,
      priority: priorityValue(row) + 2,
      source: row.custom ? 'Owner scope tracker' : 'project-control/mvp/MVP_CAPABILITY_MATRIX.csv',
      id: row.screenId,
    }));
    const setDecision = { title: 'Confirm the authoritative baseline and owner scope sign-off', reason: 'The frozen scope document says owner sign-off is pending; current source identity and release evidence are not reconciled.', priority: 0.5, source: 'project-control/mvp/MVP_FREEZE.md', id: 'DECISION' };
    return [setDecision, ...gateTasks, ...capabilityTasks].sort((a, b) => a.priority - b.priority).slice(0, 12);
  }

  function renderGenerator() {
    const tasks = prioritizedTasks();
    val('task-count').textContent = `${tasks.length} tasks / ${tasks.length} مهام`;
    val('task-list').innerHTML = tasks.map((task) => `<li><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.reason)}<br>Evidence: ${escapeHtml(task.source)} · ${escapeHtml(task.id)}</span></li>`).join('') || '<li><strong>No open prioritized work.</strong><span>Review the snapshot before making a release claim.</span></li>';
    const prompt = [
      '# SalisAuto MVP baseline — implementation handoff',
      '',
      'Work only on the listed tasks. First inspect the current repository and verify that its branch and HEAD match the agreed baseline. Do not treat this dashboard snapshot as a current passing run.',
      '',
      '## Product scope guardrails',
      '- First six months focus: Garage Management System + Spare Parts v1 + client app.',
      '- Fleet and Insurance remain basic/current-scope only.',
      '- Current Fleet scope: company-to-garage maintenance contracts and memberships; payer/driver/owner roles need evidence and confirmation.',
      '- Garage-scoped technician profile, assignment, schedule, time/progress, KPIs, supervision, knowledge and quality capabilities are current scope where verified.',
      '- Standalone Mechanics/Technicians marketplace and Rental are FUTURE.',
      '- Shared modules: Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI/Analytics, Procurement, Inventory.',
      '- Do not invent integrations, endpoint names, acceptance evidence, owners, sprint dates, or “verified” results. Mark unknown or tentative work explicitly.',
      '',
      '## Current evidence boundaries',
      `- Capability matrix snapshot date: ${base.snapshot.matrixGeneratedAt}; ${base.snapshot.total} repository rows.`,
      `- Release-gate snapshot date: ${String(base.snapshot.gatesGeneratedAt).slice(0, 10)}; PASS ${base.releaseGates.summary.PASS}, FAIL ${base.releaseGates.summary.FAIL}, UNCHECKABLE ${base.releaseGates.summary.UNCHECKABLE}; certifiable=${base.releaseGates.certifiable}.`,
      '- Reconcile dated and conflicting evidence before claiming readiness. Do not change project-control/BASELINE.json.',
      '- Keep tenant data access behind requirePermission(...) and withTenant(); add RLS for tenant tables. Do not call real government or payment endpoints.',
      '- Preserve bilingual Arabic and English UI text, approved blue/orange color tokens, logical CSS properties, and no fake records or placeholder returns.',
      '',
      '## Prioritized tasks',
      ...tasks.map((task, index) => `${index + 1}. **${task.title}** — ${task.reason} Evidence source: ${task.source} (${task.id}).`),
      '',
      '## Execution requirements',
      '1. Check repository status and read the relevant source documents before changing code. Do not overwrite unrelated working-tree edits.',
      '2. For each task, state the acceptance condition and evidence needed. If source evidence is missing, stop guessing and label the open question.',
      '3. Implement only the confirmed scope. Keep unknown, tentative, external, post-MVP, and future items distinct.',
      '4. Run the repository-mandated gates from each package. Report exact outputs and any environment blocks; never claim tests or build passed unless they ran.',
      '5. Leave changes uncommitted and unpushed for the orchestrator.',
    ].join('\n');
    val('claude-prompt').value = prompt;
  }

  function openEditor(id) {
    const row = rowIndex.get(id);
    if (!row) return;
    const edit = editOf(row);
    val('dialog-title').textContent = itemTitle(row);
    val('edit-id').value = id;
    val('edit-label').value = edit.label ?? (row.custom ? row.label : row.screenId);
    val('edit-status').innerHTML = statuses.map((status) => `<option${currentStatus(row) === status ? ' selected' : ''}>${escapeHtml(status)}</option>`).join('');
    val('edit-owner').value = currentOwner(row) === 'Unknown / غير معروف' ? '' : currentOwner(row);
    val('edit-sprint').value = currentSprint(row);
    val('edit-dependency').value = currentDependency(row);
    val('edit-evidence').value = edit.evidence ?? row.evidence ?? '';
    val('edit-notes').value = edit.notes ?? row.notes ?? '';
    val('edit-dialog').showModal();
  }

  function createTentative() {
    const id = `USER-ITEM-${Date.now()}`;
    const row = { screenId: id, capability: 'UNKNOWN', module: 'unknown', scopeClass: 'MVP', slice: 'OWNER_SCOPE', deliveryClassification: 'UNKNOWN / TENTATIVE', mvpPriority: 'P1', evidence: 'Unknown — owner confirmation required', notes: 'Tentative item entered in the control center; repository evidence not attached yet.', label: 'New tentative capability or question', custom: true };
    state.customRows.unshift(row);
    persist();
    asRows();
    openEditor(id);
  }

  function saveEditor(event) {
    if (event) event.preventDefault();
    const id = val('edit-id').value;
    const row = rowIndex.get(id);
    if (!row) return;
    const next = {
      ...editOf(row),
      label: val('edit-label').value.trim() || id,
      status: val('edit-status').value,
      owner: val('edit-owner').value.trim() || 'Unknown / غير معروف',
      sprint: val('edit-sprint').value,
      dependency: val('edit-dependency').value,
      evidence: val('edit-evidence').value.trim() || 'Unknown — no evidence link recorded',
      notes: val('edit-notes').value.trim() || 'Unknown / غير معروف',
      editedAt: new Date().toISOString(),
    };
    state.edits[id] = next;
    if (row.custom) {
      const item = state.customRows.find((entry) => entry.screenId === id);
      if (item) item.label = next.label;
    }
    persist();
    val('edit-dialog').close();
    renderMatrix(); renderOverview();
  }

  function addDecision(event) {
    if (event) event.preventDefault();
    state.decisions.push({
      date: new Date().toISOString().slice(0, 10),
      title: val('decision-title').value.trim(),
      area: val('decision-area').value,
      status: val('decision-status').value,
      detail: val('decision-detail').value.trim(),
      owner: val('decision-owner').value.trim() || 'Unknown / غير معروف',
    });
    persist();
    val('decision-dialog').close();
    val('decision-form').reset();
    renderDecisions(); renderOverview();
  }

  function exportWorkspace() {
    const content = {
      exportedAt: new Date().toISOString(),
      sourceSnapshot: base.snapshot,
      edits: state.edits,
      customRows: state.customRows,
      decisions: state.decisions,
    };
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `salis-delivery-workspace-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    URL.revokeObjectURL(url);
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(val('claude-prompt').value);
      val('copy-prompt').textContent = 'Copied / تم النسخ';
    } catch {
      val('claude-prompt').focus(); val('claude-prompt').select(); document.execCommand('copy');
      val('copy-prompt').textContent = 'Copied / تم النسخ';
    }
  }

  function downloadPrompt() {
    const blob = new Blob([val('claude-prompt').value], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'salisauto-next-implementation-prompt.md'; link.click();
    URL.revokeObjectURL(url);
  }

  function wire() {
    document.querySelectorAll('.nav-item').forEach((button) => button.addEventListener('click', () => showView(button.dataset.view)));
    document.querySelectorAll('[data-open-view]').forEach((button) => button.addEventListener('click', () => showView(button.dataset.openView)));
    ['matrix-search', 'filter-module', 'filter-role', 'filter-sprint', 'filter-status', 'filter-dependency'].forEach((id) => val(id).addEventListener(id === 'matrix-search' ? 'input' : 'change', () => { state.page = 0; renderMatrix(); }));
    val('clear-filters').addEventListener('click', () => { ['matrix-search', 'filter-module', 'filter-role', 'filter-sprint', 'filter-status', 'filter-dependency'].forEach((id) => { val(id).value = ''; }); state.page = 0; renderMatrix(); });
    val('page-prev').addEventListener('click', () => { state.page = Math.max(0, state.page - 1); renderMatrix(); });
    val('page-next').addEventListener('click', () => { state.page += 1; renderMatrix(); });
    val('edit-form').addEventListener('submit', saveEditor);
    val('save-edit').addEventListener('click', saveEditor);
    val('add-row').addEventListener('click', createTentative);
    val('new-decision').addEventListener('click', () => val('decision-dialog').showModal());
    val('decision-form').addEventListener('submit', addDecision);
    val('save-decision').addEventListener('click', addDecision);
    val('export-data').addEventListener('click', exportWorkspace);
    val('copy-prompt').addEventListener('click', copyPrompt);
    val('download-prompt').addEventListener('click', downloadPrompt);
    val('refresh-priorities').addEventListener('click', renderGenerator);
    val('help-button').addEventListener('click', () => val('help-dialog').showModal());
  }

  function init() {
    if (!base?.matrix || !Array.isArray(base.matrix)) return;
    setDateFields();
    populateFilters();
    wire();
    renderOverview();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
