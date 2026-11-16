import fs from 'node:fs'
const RE = /^\s*"((?:[^"\\]|\\.)+)":\s*"((?:[^"\\]|\\.)*)"/gm
const ARABIC = /[؀-ۿ]/
const files = ['src/data/generated/ar.ts', 'src/data/ar-supplement.ts', 'src/data/ar-overrides-1.ts', 'src/data/ar-overrides-2.ts', 'src/data/ar-overrides-3.ts']
const dict = {}; const src = {}
for (const f of files) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(RE)) { dict[m[1]] = m[2]; src[m[1]] = f } }
console.log('entries (later files win):',Object.keys(dict).length)
const exact=(k)=>dict[k]??'(none)'
for(const k of ['Job card','Job Card','Job cards','Job Cards','Estimate','Estimates','Quotation','Quote','Invoice','Bay','Bays','Service Bay','Technician','Technicians','Check-In','Check-in','Check In','Quality Check','Quality Control','Delivery','Approval','Approvals','Approve','Customer','Customers','Supplier','Suppliers','Vendor','Purchase Order','Purchase order','Goods Receipt','Inspection','Parts','Spare parts','Odometer','Plate','Save','Cancel','Delete','Submit','Branch','Workshop','Garage','Labor','Labour','Warranty','Receivables','Payables','Dashboard','Sign In','Sign in','Logout','Log out'])console.log(JSON.stringify(k),'→',exact(k))
// how is "job card" rendered inside longer strings
const variants=(re,arRe)=>{const c={};for(const [k,v] of Object.entries(dict)){if(re.test(k)){for(const a of arRe){if(a.re.test(v))c[a.n]=(c[a.n]||0)+1}}}return c}
console.log('job card →',JSON.stringify(variants(/\bjob cards?\b/i,[{n:'بطاقة/بطاقات (العمل)',re:/بطاق/},{n:'أمر عمل',re:/أمر( |_)?(ال)?عمل|أوامر/},{n:'كرت',re:/كرت|كروت/},{n:'مهمة',re:/مهم/}])))
console.log('estimate →',JSON.stringify(variants(/\bestimates?\b/i,[{n:'تقدير',re:/تقدير/},{n:'عرض سعر',re:/عرض( ال)?سعر|عروض/},{n:'تسعير',re:/تسعير/},{n:'مقايسة',re:/مقايس/},{n:'تكلفة تقديرية',re:/تقديري/}])))
console.log('bay →',JSON.stringify(variants(/\bbays?\b/i,[{n:'خليج',re:/خليج/},{n:'مسار الخدمة',re:/مسار/},{n:'منصة',re:/منص/},{n:'رصيف',re:/رصيف/},{n:'حجرة/موقف',re:/موقف|حجر/}])))
console.log('check-in →',JSON.stringify(variants(/\bcheck[- ]?ins?\b/i,[{n:'استلام',re:/استلام/},{n:'تسجيل الوصول',re:/تسجيل (ال)?وصول/},{n:'تسجيل دخول',re:/تسجيل (ال)?دخول/},{n:'وصول',re:/(?<!تسجيل )وصول/}])))
console.log('customer →',JSON.stringify(variants(/\bcustomers?\b/i,[{n:'عميل/عملاء',re:/عميل|عملاء|العميل/},{n:'زبون',re:/زبون|زبائن/}])))
console.log('supplier/vendor →',JSON.stringify(variants(/\b(suppliers?|vendors?)\b/i,[{n:'مورد',re:/مورد/},{n:'بائع',re:/بائع/},{n:'مزود',re:/مزود/}])))
console.log('quality check/control →',JSON.stringify(variants(/\bquality (check|control)\b|\bQC\b/i,[{n:'فحص الجودة',re:/فحص (ال)?جودة/},{n:'مراقبة الجودة',re:/مراقبة (ال)?جودة/},{n:'ضبط الجودة',re:/ضبط (ال)?جودة/},{n:'رقابة الجودة',re:/رقابة/}])))
console.log('approve →',JSON.stringify(variants(/\bapprov/i,[{n:'موافقة/وافق',re:/موافق|وافق/},{n:'اعتماد/اعتمد',re:/اعتم/},{n:'قبول',re:/قبول|قبل/}])))
console.log('technician →',JSON.stringify(variants(/\btechnicians?\b/i,[{n:'فني',re:/فني|فنيين|فنيون/},{n:'ميكانيكي',re:/ميكانيك/},{n:'تقني',re:/تقني/}])))
console.log('invoice →',JSON.stringify(variants(/\binvoices?\b/i,[{n:'فاتورة',re:/فاتور|فواتير/}])))
// untranslated: value equals key or value has no Arabic letters
const latinOnly=Object.entries(dict).filter(([k,v])=>/[A-Za-z]{3}/.test(k)&&!/[؀-ۿ]/.test(v))
console.log('entries whose Arabic has no Arabic letters:',latinOnly.length,latinOnly.slice(0,25).map(([k,v])=>k+'='+v).join(' ; '))
const same=Object.entries(dict).filter(([k,v])=>k===v)
console.log('value === key:',same.length)
// deterministic sample of 100
const keys=Object.keys(dict).sort();const step=Math.floor(keys.length/100);const sample=[];for(let i=0;i<100;i++)sample.push(keys[i*step])
fs.writeFileSync('../audit-2026-11-14/_work/lane05-uiux/arabic-sample-100.txt',sample.map((k,i)=>`${i+1}. ${k} => ${dict[k]}   [${src[k].split('/').pop()}]`).join('\n'))

