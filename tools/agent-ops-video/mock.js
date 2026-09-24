// Mock window.claude runtime with seeded, live-looking data for headless capture.
(() => {
  const NOW = Date.now();
  const min = m => NOW - m * 60000;
  let lang = "en";
  try { lang = localStorage.getItem("salis-ops-lang") || "en"; } catch (_) {}
  const AR = lang === "ar";

  const done = ["sophie","sharon","mape","zenith","max","sebo","barbara","cody","theo","sienna","juno","ethan","remy","dina","sage","sandra","vex","nora","cindy","aria"];
  const running = ["orion","linx","stella","cara","lyra"];
  const queued = ["ava","instar","celia","adam","dimarko","ivy","phoenix","oscar"];
  const blocked = ["blake","cena"];
  const tasks = {
    orion: "Build the 12-slide investor & sales deck",
    linx: "Two-week LinkedIn cadence on ZATCA phase 2",
    stella: "5 AR/EN posts for ZATCA week + reply templates",
    cara: "Repurpose the ZATCA phase-2 article into 3 channels",
    lyra: "Refresh brand guidelines for the bilingual site",
    blake: "Waiting on pricing tiers from Zenith",
    cena: "Needs the final demo script before role-play",
  };
  const sugg = {
    sophie: "Lead with ZATCA phase-2 readiness — no regional GMS owns it yet.",
    zenith: "Price per branch, not per seat — matches how chains budget.",
    theo: "Put the ZATCA badge above the fold on the Arabic hero.",
    sienna: "Open every demo with the invoice QR in the first 90 seconds.",
  };
  const state = {};
  const put = (arr, s) => arr.forEach((slug, i) => state[slug] = { status: s, task: tasks[slug] || "", runs: s === "done" ? 1 + (i % 3) : (s === "running" ? 1 : 0), updatedAt: min(5 + i * 7), lastSuggestion: sugg[slug] || "" });
  put(done, "done"); put(running, "running"); put(queued, "queued"); put(blocked, "blocked");

  const kinds = ["outcome","suggestion","plan","approach"];
  const outputs = [];
  done.forEach((slug, i) => kinds.forEach((k, j) => {
    if ((i + j) % 4 === 3) return;
    outputs.push({ id: "o" + i + j, agent: slug, agentName: slug[0].toUpperCase() + slug.slice(1), kind: k, text: "Deliverable for SalisAuto — " + k, source: "claude", ts: min(10 + i * 11 + j) });
  }));

  const actEN = [
    ["SAHEL","delegated the investor deck to Orion",2],["Orion","started a run",3],["Linx","started a run",6],
    ["Stella","started a run",9],["Theo","completed a run",14],["Sienna","completed a run",21],
    ["SAHEL","queued 8 agents for the GTM push",27],["Juno","completed a run",33],["Blake","marked blocked",41],
    ["Zenith","completed a run",52],["Sophie","completed a run",64],["Barbara","completed a run",78],
  ];
  const actAR = [
    ["ساهل","فوّض عرض المستثمرين إلى Orion",2],["Orion","بدأ تشغيلاً",3],["Linx","بدأ تشغيلاً",6],
    ["Stella","بدأ تشغيلاً",9],["Theo","أكمل تشغيلاً",14],["Sienna","أكمل تشغيلاً",21],
    ["ساهل","وضع ٨ وكلاء في قائمة الانتظار لدفعة GTM",27],["Juno","أكمل تشغيلاً",33],["Blake","عُلّم كمعطّل",41],
    ["Zenith","أكمل تشغيلاً",52],["Sophie","أكمل تشغيلاً",64],["Barbara","أكمل تشغيلاً",78],
  ];
  const activity = { items: (AR ? actAR : actEN).map(([agent, action, m]) => ({ agent, action, t: min(m) })) };
  const automation = { mode: "frequent", lastAutoRunAt: min(38) };

  const posts = [
    { id: "p1", status: "scheduled", platforms: ["linkedin","x"], scheduleAt: new Date("2026-09-28T09:00:00+03:00").getTime(), createdAt: min(20),
      text: "ZATCA phase 2 is live for most Saudi workshops. SalisAuto issues compliant e-invoices with QR and 15% VAT breakdown from the job card — no re-keying.\nالمرحلة الثانية من فاتورة هيئة الزكاة والضريبة والجمارك: فواتير متوافقة من بطاقة العمل مباشرة." },
    { id: "p2", status: "scheduled", platforms: ["instagram","facebook"], scheduleAt: new Date("2026-09-29T19:30:00+03:00").getTime(), createdAt: min(55),
      text: "One job card, six portals: technician, customer, purchasing, parts network, B2B and admin — in Arabic and English.\nبطاقة عمل واحدة وستّ بوابات — بالعربية والإنجليزية." },
    { id: "p3", status: "posted", platforms: ["linkedin"], createdAt: min(300),
      text: "Hijri and Gregorian dates on every invoice, report and reminder. Built for Saudi Arabia from day one.\nالتاريخ الهجري والميلادي في كل فاتورة وتقرير وتذكير." },
    { id: "p4", status: "draft", platforms: ["youtube"], createdAt: min(420),
      text: "Before vs after: a Riyadh workshop's day on paper ledgers, then on SalisAuto. (script by Leo)" },
  ];

  const chats = {
    _lead: { messages: [
      { role: "user", text: "We launch the KSA campaign Monday. Plan the week and assign owners." },
      { role: "agent", text: "Plan for launch week:\n1. Orion — investor & sales deck (running)\n2. Theo — Arabic-first landing page (done, ZATCA above the fold)\n3. Linx + Stella — LinkedIn cadence and 5 AR/EN posts (running)\n4. Juno — 5-email trial-to-paid flow (done)\n5. Celia — cold sequence to 40 workshop chains (queued)\n\nBlocked: Blake needs Zenith's pricing tiers. I'll unblock that first." },
      { role: "tool", text: "delegate → Zenith · \"Finalize per-branch pricing tiers for Blake\"" },
      { role: "tool", text: "delegate → Celia · \"Draft 3-email cold sequence, 1 CTA\"" },
      { role: "agent", text: "Done. Zenith and Celia are queued; auto-run picks them up every 4 hours. I'll report back when the deck lands." },
    ] },
  };
  if (AR) chats._lead = { messages: [
    { role: "user", text: "نطلق حملة السعودية يوم الاثنين. خطّط للأسبوع ووزّع المسؤوليات." },
    { role: "agent", text: "خطة أسبوع الإطلاق:\n١. Orion — عرض المستثمرين والمبيعات (قيد التشغيل)\n٢. Theo — صفحة هبوط عربية أولاً (منجز)\n٣. Linx وStella — منشورات لينكدإن (قيد التشغيل)\n٤. Juno — سلسلة بريد من التجربة إلى الاشتراك (منجز)" },
    { role: "tool", text: "delegate → Zenith · \"per-branch pricing tiers\"" },
    { role: "agent", text: "تم. Zenith وCelia في قائمة الانتظار." },
  ] };

  const snapDocs = obj => ({ docs: Object.entries(obj).map(([id, d]) => ({ id, data: () => d })) });
  const snapList = arr => ({ docs: arr.map(d => ({ id: d.id, data: () => d })) });
  const col = name => {
    const snap = () => name === "state" ? snapDocs(state) : name === "outputs" ? snapList(outputs) : name === "posts" ? snapList(posts) : { docs: [] };
    const q = { orderBy: () => q, limit: () => q, onSnapshot: cb => { setTimeout(() => cb(snap()), 0); return () => {}; }, add: async () => ({}) };
    return q;
  };
  const docData = path => path === "meta/activity" ? activity : path === "meta/automation" ? automation : path.startsWith("chats/") ? chats[path.slice(6)] : null;
  const doc = path => ({
    onSnapshot: cb => { setTimeout(() => { const d = docData(path); cb({ exists: !!d, data: () => d }); }, 0); return () => {}; },
    get: async () => { const d = docData(path); return { exists: !!d, data: () => d }; },
    set: async () => {}, update: async () => {}, delete: async () => {},
  });
  const db = { collection: col, doc };
  const sample = async (p) => ({ text: "" });
  sample.json = async () => ({});
  const mcp = { listTools: async () => ({ servers: [
    { server: "Metricool Social Media Management", authStatus: "connected" },
    { server: "Typefully - Social Media Scheduler", authStatus: "connected" },
  ] }), server: async () => ({}) };
  const user = { can: () => true };
  window.claude = { use: async name => ({ db, sample, mcp, user }[name] || null) };
})();
