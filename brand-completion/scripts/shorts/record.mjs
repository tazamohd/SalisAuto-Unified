// Deterministic "screen recording" of the real app on demo data, for the shorts.
// Scrolls the page's largest scroll container a little per frame and screenshots each frame at 390x844, DPR 2.
//   cd app && npx vite --port 5179      (demo build, no API)
//   node brand-completion/scripts/shorts/record.mjs <out> <ar|en> [clip-id]
// Output: <out>/<lang>/<clip>/f0000.jpg … + clip.json. APP_URL overrides http://localhost:5179.
import { createRequire } from "module"; const { chromium } = createRequire("/opt/node22/lib/node_modules/")("playwright");
import fs from 'fs';
const OUT = process.argv[2], lang = process.argv[3], only = process.argv[4];
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
// clip: route, hold-in frames, scroll frames, scroll distance (px or 'max'), hold-out frames
const CLIPS = [
  { id:'jobcards',  route:'/job-cards',                    hold:20, scroll:70, dist:520, tail:10 },
  { id:'jobdetail', route:'/job-card-detail',              hold:45, scroll:0,  dist:0,   tail:0 },
  { id:'qc',        route:'/workshop-qc',                  hold:10, scroll:60, dist:'max', tail:15 },
  { id:'approval',  route:'/customer-approval',            hold:20, scroll:110, dist:'max', tail:30 },
  { id:'apphome',   route:'/customer-app/home',            hold:40, scroll:0,  dist:0,   tail:0 },
  { id:'tracking',  route:'/customer-app/service-tracking',hold:20, scroll:60, dist:'max', tail:25 },
  { id:'calendar',  route:'/workshop-calendar',            hold:20, scroll:90, dist:700, tail:15 },
  { id:'dashboard', route:'/dashboard',                    hold:30, scroll:70, dist:600, tail:10 },
  // batch 2
  { id:'invoices',      route:'/invoices',                  hold:20, scroll:70,  dist:420,  tail:10 },
  { id:'invoicedetail', route:'/invoice-detail',            hold:20, scroll:130, dist:'max', tail:25 },
  { id:'inventory',     route:'/inventory',                 hold:25, scroll:110, dist:'max', tail:20 },
  { id:'custappts',     route:'/customer-app/appointments', hold:45, scroll:0,   dist:0,    tail:0 },
  { id:'vehicles',      route:'/vehicles',                  hold:20, scroll:100, dist:700,  tail:15 },
  { id:'customers',     route:'/customers',                 hold:20, scroll:60,  dist:'max', tail:20 },
  { id:'custportal',    route:'/customer-portal',           hold:25, scroll:110, dist:'max', tail:20, role:'customer' },
  { id:'techportal',    route:'/technician-portal',         hold:25, scroll:110, dist:'max', tail:20, role:'technician' },
  // batch 3 (marketing/content-bank/copy/shorts-batch3.json)
  { id:'bays',          route:'/service-bay-dashboard',     hold:25, scroll:100, dist:700,  tail:20 },
  { id:'roles',         route:'/roles-permissions',         hold:25, scroll:100, dist:700,  tail:20 },
  { id:'vin',           route:'/vin-decoder',               hold:30, scroll:90,  dist:'max', tail:25 },
  { id:'kiosk',         route:'/kiosk-check-in',            hold:30, scroll:90,  dist:'max', tail:25 },
  { id:'journal',       route:'/journal-entries',           hold:20, scroll:100, dist:700,  tail:20 },
  { id:'purchaseorders',route:'/purchase-orders',           hold:20, scroll:90,  dist:600,  tail:20 },
];
const SCROLLER = `(()=>{let best=null,bh=0;for(const el of document.querySelectorAll('*')){const cs=getComputedStyle(el);if((cs.overflowY==='auto'||cs.overflowY==='scroll')&&el.scrollHeight-el.clientHeight>bh&&el.clientHeight>300&&el.tagName!=='NAV'){best=el;bh=el.scrollHeight-el.clientHeight;}}const d=document.scrollingElement;if(d&&d.scrollHeight-d.clientHeight>bh)best=d;return best;})()`;
const ROLES = { owner:['المالك / الرئيس التنفيذي','Owner / CEO'], technician:['فني','Technician'], customer:['عميل','Customer'] };
const b = await chromium.launch();
const pages = {};
async function pageFor(role){
  if (pages[role]) return pages[role];
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true });
  const p = await ctx.newPage();
  await p.goto((process.env.APP_URL||'http://localhost:5179')+'/login',{waitUntil:'networkidle'});
  if (lang==='en') { await p.getByText('English').first().click(); await p.waitForTimeout(600); }
  await p.getByText(ROLES[role][lang==='ar'?0:1], {exact:false}).first().click(); await p.waitForTimeout(300);
  await p.getByRole('button',{name: lang==='ar'?'تسجيل الدخول':'Sign in'}).first().click(); await p.waitForTimeout(2500);
  return (pages[role] = p);
}
for (const c of CLIPS) {
  if (only && !only.split(',').includes(c.id)) continue;
  const p = await pageFor(c.role || 'owner');
  const dir = `${OUT}/${lang}/${c.id}`; fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
  await p.goto((process.env.APP_URL||'http://localhost:5179')+c.route,{waitUntil:'networkidle'}); await p.waitForTimeout(1800);
  await p.addStyleTag({content:'*{transition:none!important;animation-play-state:paused!important;scroll-behavior:auto!important} ::-webkit-scrollbar{display:none}'});
  const max = await p.evaluate(`(()=>{const m=${SCROLLER}; return m? m.scrollHeight-m.clientHeight : 0;})()`);
  const dist = c.dist==='max' ? max : Math.min(c.dist, max);
  let n=0; const shot = async ()=>{ await p.screenshot({path:`${dir}/f${String(n++).padStart(4,'0')}.jpg`, type:'jpeg', quality:92}); };
  await shot(); const still = `${dir}/f0000.jpg`;
  for (let i=1;i<c.hold;i++) fs.copyFileSync(still, `${dir}/f${String(n++).padStart(4,'0')}.jpg`);
  for (let i=1;i<=c.scroll;i++) { const y = Math.round(dist*ease(i/c.scroll)); await p.evaluate(`(()=>{const m=${SCROLLER}; if(m) m.scrollTop=${y};})()`); await p.waitForTimeout(30); await shot(); }
  const last = `${dir}/f${String(n-1).padStart(4,'0')}.jpg`;
  for (let i=0;i<c.tail;i++) fs.copyFileSync(last, `${dir}/f${String(n++).padStart(4,'0')}.jpg`);
  fs.writeFileSync(`${dir}/clip.json`, JSON.stringify({id:c.id, route:c.route, frames:n, scrolled:dist, max}));
  console.log(lang, c.id, 'frames', n, 'scroll', dist, '/', max);
}
await b.close();
