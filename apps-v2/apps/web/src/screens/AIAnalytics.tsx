/**
 * AIAnalytics — GENERATED from project/AIAnalytics.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class AIAnalytics extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="ai-analytics";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
    const kpis=[
      {icon:"MessageSquare",label:t("Total Queries"),value:"4,821",trend:"+24%",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
      {icon:"Clock",label:t("Avg Response Time"),value:"1.2s",trend:"-15%",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},
      {icon:"ThumbsUp",label:t("Satisfaction Rate"),value:"96.4%",trend:"+2.1%",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")},
      {icon:"Cpu",label:t("Tokens Used"),value:"2.4M",trend:"+18%",iconStyle:ic("rgba(249,115,22,.1)","#F97316")}
    ];
    const topics=[
      {label:t("Revenue & Finance"),count:"1,245",pct:100,color:"#0A5ED7"},
      {label:t("Job Cards & Workshop"),count:"986",pct:79,color:"#0BB3FF"},
      {label:t("Inventory"),count:"724",pct:58,color:"#F97316"},
      {label:t("Customer Queries"),count:"612",pct:49,color:"#0B1F3B"},
      {label:t("Scheduling"),count:"458",pct:37,color:"#64748B"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,kpis,topics,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("AI Analytics"),subtitle:t("AI Platform"),usageOverTime:t("Usage Over Time"),topTopics:t("Top Topics")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="AI Analytics" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  {V.userName}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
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
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{ position: "relative" }}>
                  <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                  <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                    <Icon name="Activity" size="28" />
                  </div>
                </div>
                <div>
                  <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {V.t?.title}
                  </h1>
                  <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                    {V.t?.subtitle}
                  </p>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h4 style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h4>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: "11px", fontWeight: "600", color: "#0A5ED7", marginTop: "4px" }}>
                        <Icon name="ArrowUpRight" size="12" />
                        {k?.trend}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.usageOverTime}
                  </h3>
                  <svg viewBox="0 0 600 180" style={{ width: "100%", height: "auto", display: "block" }}>
                    <defs>
                      <lineargradient id="aiG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                      </lineargradient>
                    </defs>
                    <path d="M20,140 C77,130 134,110 191,90 C248,70 305,60 362,50 C419,40 476,35 533,25 L533,160 L20,160 Z" fill="url(#aiG)" />
                    <path d="M20,140 C77,130 134,110 191,90 C248,70 305,60 362,50 C419,40 476,35 533,25" fill="none" stroke="#0A5ED7" strokeWidth="2.5" strokeLinecap="round" />
                    <text x="20" y="176" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Jan
                    </text>
                    <text x="191" y="176" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Mar
                    </text>
                    <text x="362" y="176" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      May
                    </text>
                    <text x="533" y="176" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Jul
                    </text>
                  </svg>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.topTopics}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {list(V.topics).map((tp: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                            <span style={{ color: "var(--text-body)" }}>
                              {tp?.label}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
                              {tp?.count}
                            </span>
                          </div>
                          <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                            <div style={css(`height:100%;width:${tp?.pct ?? ""}%;background:${tp?.color ?? ""};border-radius:9999px`)} />
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AIAnalytics);
