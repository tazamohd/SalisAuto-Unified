/**
 * ReportsAnalytics — GENERATED from project/ReportsAnalytics.dc.html by tools/dc2tsx.mjs.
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

class ReportsAnalytics extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},period:"month"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Reports"))};});
    const p=this.state.period;
    const periodTabs=[["week",t("This Week")],["month",t("This Month")],["quarter",t("This Quarter")],["year",t("This Year")]].map(([id,label])=>({label,select:()=>this.setState({period:id}),
      style:p===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)"}));
    const pill=(bg,fg)=>"font-size:11px;font-weight:600;padding:2px 8px;border-radius:9999px;display:inline-flex;align-items:center;gap:3px;background:"+bg+";color:"+fg;
    const kpis=[
      {icon:"DollarSign",label:t("Total Revenue"),value:"SAR 128,450",change:"↑ 12.3%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Wrench",label:t("Jobs Completed"),value:"142",change:"↑ 8.5%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"TrendingUp",label:t("Avg Job Value"),value:"SAR 904",change:"↑ 3.2%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Users",label:t("Customer Retention"),value:"87%",change:"↑ 2.1%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:8px;border-radius:8px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"}
    ];
    const months=rtl?["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو"]:["Jan","Feb","Mar","Apr","May","Jun","Jul"];
    const vals=[82,95,78,110,92,125,128];
    const maxV=Math.max(...vals);
    const revBars=months.map((m,i)=>({label:m,value:vals[i]+"K",heightStyle:"height:"+Math.round(vals[i]/maxV*100)+"%"}));
    const serviceBreakdown=[
      {label:t("Maintenance"),pct:35,barStyle:"background:var(--salis-gradient)"},
      {label:t("Repair"),pct:28,barStyle:"background:#0BB3FF"},
      {label:t("Diagnostics"),pct:18,barStyle:"background:var(--salis-blue)"},
      {label:t("Inspection"),pct:12,barStyle:"background:#64748B"},
      {label:t("Tire Service"),pct:7,barStyle:"background:#0B1F3B"}
    ];
    const techPerf=[
      {name:"Yousef Al-Otaibi",initial:"Y",jobs:"38",revenue:"SAR 34,200",rating:"4.9",util:85},
      {name:"Bandar Al-Qahtani",initial:"B",jobs:"31",revenue:"SAR 27,900",rating:"4.7",util:72},
      {name:"Faisal Al-Harbi",initial:"F",jobs:"29",revenue:"SAR 26,100",rating:"4.8",util:68},
      {name:"Nasser Al-Dosari",initial:"N",jobs:"22",revenue:"SAR 19,800",rating:"4.6",util:52}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,periodTabs,kpis,revBars,serviceBreakdown,techPerf,
      t:{admin:t("ADMIN"),logout:t("Logout"),reportsTitle:t("Reports & Analytics"),financialOverview:t("Financial Overview"),export:t("Export Report"),
        revenueAnalysis:t("Revenue Analysis"),serviceBreakdown:t("Service Breakdown"),techPerformance:t("Technician Performance"),
        technician:t("Technician"),jobsCompleted:t("Jobs Completed"),revenue:t("Total Revenue"),rating:t("Rating"),utilization:t("Utilization")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Reports-Analytics" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1200px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="BarChart3" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.reportsTitle}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                      {V.t?.financialOverview}
                    </p>
                  </div>
                </div>
                <div style={{ flex: "1" }} />
                <div style={{ display: "flex", borderRadius: "8px", border: "1px solid var(--border-default)", overflow: "hidden" }}>
                  {list(V.periodTabs).map((pt: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <button onClick={pt?.select} style={css(`height:34px;padding:0 14px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;${pt?.style ?? ""}`)}>
                        {pt?.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
                <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "36px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Icon name="Download" size="14" />
                  {V.t?.export}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "18px", display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                      </div>
                      <h3 dir="ltr" style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h3>
                      <span style={css(k?.changeStyle)}>
                        {k?.change}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.revenueAnalysis}
                  </h3>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "8px", height: "180px", paddingTop: "8px" }}>
                    {list(V.revBars).map((bar: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", height: "100%", justifyContent: "flex-end" }}>
                          <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)" }}>
                            {bar?.value}
                          </span>
                          <div style={css(`width:100%;border-radius:4px 4px 0 0;background:var(--salis-gradient);${bar?.heightStyle ?? ""};min-height:4px;transform-origin:bottom;animation:growBar .8s ease`)} />
                          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                            {bar?.label}
                          </span>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.serviceBreakdown}
                  </h3>
                  {list(V.serviceBreakdown).map((sb: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                          <span style={{ color: "var(--text-body)" }}>
                            {sb?.label}
                          </span>
                          <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                            {sb?.pct}
                            {"%"}
                          </span>
                        </div>
                        <div style={{ height: "6px", borderRadius: "3px", background: "var(--surface-inset)" }}>
                          <div style={css(`height:100%;border-radius:3px;${sb?.barStyle ?? ""};width:${sb?.pct ?? ""}%`)} />
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)" }}>
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.techPerformance}
                  </h3>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.technician}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.jobsCompleted}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.revenue}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.rating}
                      </th>
                      <th style={{ padding: "10px 20px", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.utilization}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.techPerf).map((tp: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ borderBottom: "1px solid var(--border-default)" }}>
                          <td style={{ padding: "12px 20px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                                {tp?.initial}
                              </span>
                              <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {tp?.name}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: "12px 16px", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {tp?.jobs}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 16px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {tp?.revenue}
                          </td>
                          <td style={{ padding: "12px 16px", textAlign: "center", fontSize: "13px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {"★ "}
                            {tp?.rating}
                          </td>
                          <td style={{ padding: "12px 20px", textAlign: "center" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", justifyContent: "center" }}>
                              <div style={{ width: "60px", height: "4px", borderRadius: "2px", background: "var(--surface-inset)" }}>
                                <div style={css(`height:100%;border-radius:2px;background:var(--salis-gradient);width:${tp?.util ?? ""}%`)} />
                              </div>
                              <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                                {tp?.util}
                                {"%"}
                              </span>
                            </div>
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ReportsAnalytics);
