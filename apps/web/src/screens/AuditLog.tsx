/**
 * AuditLog — GENERATED from project/AuditLog.dc.html by tools/dc2tsx.mjs.
 *
 * Do not edit. Change the design file and re-run `npm run screens:generate`.
 */
/* eslint-disable */
// @ts-nocheck — the logic block is carried across from the prototype's
// untyped JS (implicit any params, loosely-shaped state). ts-nocheck silences
// those *semantic* errors while still reporting *syntax* errors, which is what
// catches transpiler bugs. Hand-written app code under src/app is fully typed.
import React from "react";
import { DCLogic, Icon, css, cx, list, mergeStyle, pseudo, vals } from "@/dc/runtime";
import { withScreenRuntime, type ScreenRuntime } from "@/dc/withScreenRuntime";


type Props = { theme?: any; lang?: any; [key: string]: any } & ScreenRuntime;

class AuditLog extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},filter:"all"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Settings"))};});
    const f=this.state.filter;
    const filterTabs=[["all",rtl?"الكل":"All"],["auth",rtl?"مصادقة":"Auth"],["data",rtl?"بيانات":"Data"],["system",rtl?"نظام":"System"]].map(([id,label])=>({label,select:()=>this.setState({filter:id}),
      style:f===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)"}));
    const logEntries=[
      {icon:"LogIn",user:"Khalid Al-Amri",action:rtl?"سجل دخول":"logged in",detail:rtl?"جلسة جديدة — متصفح Chrome":"New session — Chrome browser",time:"10:02 AM",ip:"192.168.1.45",dotColor:"background:var(--salis-blue)",iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",cat:"auth"},
      {icon:"Plus",user:"Khalid Al-Amri",action:rtl?"أنشأ بطاقة عمل":"created job card",detail:"JC-A3F8B2C1 — Ahmed Al-Rashid · Toyota Camry",time:"10:15 AM",ip:"192.168.1.45",dotColor:"background:var(--salis-blue)",iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",cat:"data"},
      {icon:"UserPlus",user:"Khalid Al-Amri",action:rtl?"عيّن فني":"assigned technician",detail:"Yousef Al-Otaibi → JC-A3F8B2C1",time:"10:18 AM",ip:"192.168.1.45",dotColor:"background:#0BB3FF",iconBg:"background:rgba(11,179,255,.08);color:#0BB3FF",cat:"data"},
      {icon:"CheckCircle",user:"Yousef Al-Otaibi",action:rtl?"أكمل الفحص":"completed inspection",detail:rtl?"فحص متعدد النقاط — 18/22 ناجح":"Multi-point inspection — 18/22 pass",time:"11:45 AM",ip:"192.168.1.102",dotColor:"background:var(--salis-blue)",iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",cat:"data"},
      {icon:"Receipt",user:"Khalid Al-Amri",action:rtl?"أنشأ عرض سعر":"created estimate",detail:"EST-0232 — SAR 1,546.75",time:"12:10 PM",ip:"192.168.1.45",dotColor:"background:var(--salis-blue)",iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",cat:"data"},
      {icon:"Send",user:t("System"),action:rtl?"أرسل عرض السعر للعميل":"sent estimate to customer",detail:rtl?"بريد إلكتروني إلى ahmed@email.com":"Email to ahmed@email.com",time:"12:12 PM",ip:"—",dotColor:"background:#64748B",iconBg:"background:rgba(100,116,139,.06);color:#64748B",cat:"system"},
      {icon:"Shield",user:"Khalid Al-Amri",action:rtl?"غيّر إعدادات الأمان":"changed security settings",detail:rtl?"تفعيل المصادقة الثنائية":"Enabled 2FA",time:"1:30 PM",ip:"192.168.1.45",dotColor:"background:#F97316",iconBg:"background:rgba(249,115,22,.08);color:#F97316",cat:"system"},
      {icon:"LogOut",user:"Layla Al-Sulaiman",action:rtl?"سجلت خروج":"logged out",detail:rtl?"انتهاء الجلسة":"Session expired",time:"2:00 PM",ip:"192.168.1.78",dotColor:"background:#64748B",iconBg:"background:rgba(100,116,139,.06);color:#64748B",cat:"auth"}
    ];
    const filtered=f==="all"?logEntries:logEntries.filter(e=>e.cat===f);
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,filterTabs,logEntries:filtered,
      t:{auditLog:rtl?"سجل المراجعة":"Audit Log",subtitle:rtl?"تتبع جميع إجراءات النظام":"Track all system actions",export:rtl?"تصدير":"Export",loadMore:rtl?"تحميل المزيد":"Load More"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Audit-Log" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
                </p>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
                    {g?.open ? (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                          {list(g?.items).map((it: any, $index: number) => (
                            <React.Fragment key={$index}>
                              <a href={it?.href} style={css(it?.style)}>
                                <Icon name={it?.icon} size="14" />
                                <span>
                                  {it?.label}
                                </span>
                              </a>
                            </React.Fragment>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)" }}>
            <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease", maxWidth: "1100px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="ScrollText" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.auditLog}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", borderRadius: "8px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
                  {list(V.filterTabs).map((ft: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={ft?.select} style={css(`height:34px;padding:0 14px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;${ft?.style ?? ""}`)}>
                        {ft?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "34px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Download" size="14" />
                  {V.t?.export}
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0", position: "relative", paddingInlineStart: "28px" }}>
                <div style={{ position: "absolute", insetInlineStart: "13px", top: "0", bottom: "0", width: "2px", background: "var(--border-default)" }} />
                {list(V.logEntries).map((le: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", gap: "16px", padding: "14px 0", borderBottom: "1px solid var(--border-default)", position: "relative" }}>
                      <span style={css(`position:absolute;inset-inline-start:-22px;top:18px;width:10px;height:10px;border-radius:50%;${le?.dotColor ?? ""};border:2px solid var(--bg-page)`)} />
                      <div style={{ flex: "1", display: "flex", alignItems: "flex-start", gap: "12px" }}>
                        <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${le?.iconBg ?? ""}`)}>
                          <Icon name={le?.icon} size="14" />
                        </span>
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                            <span style={{ fontWeight: "600", color: "var(--text-heading)" }}>
                              {le?.user}
                            </span>
                            {" "}
                            {le?.action}
                          </p>
                          <p style={{ margin: "3px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {le?.detail}
                          </p>
                        </div>
                        <div style={{ textAlign: "end", flexShrink: "0" }}>
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                            {le?.time}
                          </span>
                          <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-faint)" }}>
                            {le?.ip}
                          </p>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "36px", padding: "0 20px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                  {V.t?.loadMore}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AuditLog);
