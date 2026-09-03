/**
 * ExecutiveReports — GENERATED from project/ExecutiveReports.dc.html by tools/dc2tsx.mjs.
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

class ExecutiveReports extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null,period:"month"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="executive-reports";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    const period=this.state.period;
    const tabStyle=a=>"height:32px;padding:0 14px;border:none;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
    const periodTabs=["week","month","quarter","year"].map(p=>({label:t(p==="week"?"This Week":p==="month"?"This Month":p==="quarter"?"This Quarter":"This Year"),click:()=>this.setState({period:p}),style:tabStyle(period===p)}));
    const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
    const kpis=[
      {icon:"DollarSign",label:t("Total Revenue"),value:"SAR 1.28M",trend:"+12.5%",trendColor:"#0A5ED7",trendIcon:"ArrowUpRight",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
      {icon:"Wrench",label:t("Jobs Completed"),value:"342",trend:"+8.2%",trendColor:"#0A5ED7",trendIcon:"ArrowUpRight",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},
      {icon:"Users",label:t("Customer Satisfaction"),value:"94.2%",trend:"+2.1%",trendColor:"#0A5ED7",trendIcon:"ArrowUpRight",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")},
      {icon:"Clock",label:t("Avg Turnaround"),value:"2.4d",trend:"-0.3d",trendColor:"#0A5ED7",trendIcon:"ArrowDownRight",iconStyle:ic("rgba(249,115,22,.1)","#F97316")}
    ];
    const serviceBreakdown=[
      {label:t("Maintenance"),pct:35,color:"#0A5ED7"},{label:t("Repair"),pct:28,color:"#0BB3FF"},{label:t("Diagnostics"),pct:18,color:"#F97316"},{label:t("Tire Service"),pct:12,color:"#0B1F3B"},{label:t("Body & Paint"),pct:7,color:"#64748B"}
    ];
    const performers=[
      {name:"Yousef Al-Otaibi",role:t("Engine Specialist"),metric:"98 "+t("jobs"),initial:"Y"},
      {name:"Bandar Al-Qahtani",role:t("Body & Paint"),metric:"74 "+t("jobs"),initial:"B"},
      {name:"Faisal Al-Harbi",role:t("Electrical"),metric:"86 "+t("jobs"),initial:"F"},
      {name:"Nasser Al-Dosari",role:t("Tires & Suspension"),metric:"62 "+t("jobs"),initial:"N"}
    ];
    const targets=[
      {label:t("Revenue Target"),actual:"SAR 1.28M",target:"SAR 1.5M",pct:"85",color:"#0A5ED7"},
      {label:t("Jobs Target"),actual:"342",target:"400",pct:"85",color:"#0BB3FF"},
      {label:t("NPS Score"),actual:"72",target:"80",pct:"90",color:"#0B1F3B"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,periodTabs,kpis,serviceBreakdown,performers,targets,
      t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Executive Dashboard"),subtitle:t("Reports & Analytics"),vsLast:t("vs Last Period"),revTrend:t("Revenue Trend"),serviceBreakdown:t("Service Breakdown"),topPerformers:t("Top Performers"),targets:t("Targets vs Actual")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Executive Dashboard" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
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
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="Crown" size="28" />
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
                <div style={{ display: "flex", gap: "10px" }}>
                  {list(V.periodTabs).map((pt: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={pt?.click} style={css(pt?.style)}>
                        {pt?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="18" />
                        </span>
                        <span style={{ fontSize: "13px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h3 dir="ltr" style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h3>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px" }}>
                        <span style={css(`display:inline-flex;align-items:center;gap:2px;font-size:12px;font-weight:600;color:${k?.trendColor ?? ""}`)}>
                          <Icon name={k?.trendIcon} size="13" />
                          {k?.trend}
                        </span>
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.vsLast}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.revTrend}
                  </h3>
                  <svg viewBox="0 0 600 200" style={{ width: "100%", height: "auto", display: "block" }}>
                    <defs>
                      <lineargradient id="exRevG" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0A5ED7" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#0A5ED7" stopOpacity="0" />
                      </lineargradient>
                    </defs>
                    <path d="M20,160 C77,140 134,120 191,110 C248,100 305,105 362,85 C419,65 476,50 533,35 C561,28 580,22 580,22 L580,180 L20,180 Z" fill="url(#exRevG)" />
                    <path d="M20,160 C77,140 134,120 191,110 C248,100 305,105 362,85 C419,65 476,50 533,35 C561,28 580,22 580,22" fill="none" stroke="#0A5ED7" strokeWidth="2.5" strokeLinecap="round" />
                    <text x="20" y="196" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Jan
                    </text>
                    <text x="134" y="196" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Mar
                    </text>
                    <text x="305" y="196" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      May
                    </text>
                    <text x="476" y="196" fontSize="11" fill="#64748B" fontFamily="Inter,sans-serif">
                      Jul
                    </text>
                  </svg>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.serviceBreakdown}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {list(V.serviceBreakdown).map((sb: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "4px" }}>
                            <span style={{ color: "var(--text-body)" }}>
                              {sb?.label}
                            </span>
                            <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-muted)" }}>
                              {sb?.pct}
                              {"%"}
                            </span>
                          </div>
                          <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                            <div style={css(`height:100%;width:${sb?.pct ?? ""}%;background:${sb?.color ?? ""};border-radius:9999px`)} />
                          </div>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 16px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.topPerformers}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {list(V.performers).map((p: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                          <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                            {p?.initial}
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {p?.name}
                            </p>
                            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                              {p?.role}
                            </p>
                          </div>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {p?.metric}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <h3 style={{ margin: "0 0 16px", fontSize: "18px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.targets}
                  </h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {list(V.targets).map((tg: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                            <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                              {tg?.label}
                            </span>
                            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              {tg?.actual}
                              {" / "}
                              {tg?.target}
                            </span>
                          </div>
                          <div style={{ height: "8px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                            <div style={css(`height:100%;width:${tg?.pct ?? ""}%;background:${tg?.color ?? ""};border-radius:9999px`)} />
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

export default withScreenRuntime(ExecutiveReports);
