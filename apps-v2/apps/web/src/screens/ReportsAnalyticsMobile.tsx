/**
 * ReportsAnalyticsMobile — GENERATED from project/ReportsAnalytics.Mobile.dc.html by tools/dc2tsx.mjs.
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

class ReportsAnalyticsMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},period:"month"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const p=this.state.period;
    const periodTabs=[["week",t("This Week")],["month",t("This Month")],["quarter",t("This Quarter")],["year",t("This Year")]].map(([id,label])=>({label,select:()=>this.setState({period:id}),style:p===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)"}));
    const pill=(bg,fg)=>"font-size:10px;font-weight:600;padding:2px 6px;border-radius:9999px;background:"+bg+";color:"+fg;
    const kpis=[
      {icon:"DollarSign",label:t("Total Revenue"),value:"128.4K",change:"↑ 12.3%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:6px;border-radius:6px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Wrench",label:t("Jobs Completed"),value:"142",change:"↑ 8.5%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:6px;border-radius:6px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"TrendingUp",label:t("Avg Job Value"),value:"SAR 904",change:"↑ 3.2%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:6px;border-radius:6px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Users",label:t("Customer Retention"),value:"87%",change:"↑ 2.1%",changeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconStyle:"padding:6px;border-radius:6px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"}
    ];
    const months=rtl?["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو"]:["Jan","Feb","Mar","Apr","May","Jun","Jul"];
    const vals=[82,95,78,110,92,125,128];const maxV=Math.max(...vals);
    const revBars=months.map((m,i)=>({label:m,value:vals[i]+"K",heightStyle:"height:"+Math.round(vals[i]/maxV*100)+"%"}));
    const serviceBreakdown=[
      {label:t("Maintenance"),pct:35,barStyle:"background:var(--salis-gradient)"},
      {label:t("Repair"),pct:28,barStyle:"background:#0BB3FF"},
      {label:t("Diagnostics"),pct:18,barStyle:"background:var(--salis-blue)"},
      {label:t("Inspection"),pct:12,barStyle:"background:#64748B"},
      {label:t("Tire Service"),pct:7,barStyle:"background:#0B1F3B"}
    ];
    const techPerf=[
      {name:"Yousef Al-Otaibi",initial:"Y",jobs:"38",revenue:"SAR 34.2K",rating:"4.9"},
      {name:"Bandar Al-Qahtani",initial:"B",jobs:"31",revenue:"SAR 27.9K",rating:"4.7"},
      {name:"Faisal Al-Harbi",initial:"F",jobs:"29",revenue:"SAR 26.1K",rating:"4.8"},
      {name:"Nasser Al-Dosari",initial:"N",jobs:"22",revenue:"SAR 19.8K",rating:"4.6"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      periodTabs,kpis,revBars,serviceBreakdown,techPerf,
      t:{reportsTitle:t("Reports & Analytics"),revenueAnalysis:t("Revenue Analysis"),serviceBreakdown:t("Service Breakdown"),techPerformance:t("Technician Performance"),jobs:t("jobs")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Reports-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/reports"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.reportsTitle}
            </h1>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", gap: "6px", overflowX: "auto", background: "var(--surface-card)" }}>
          {list(V.periodTabs).map((pt: any, $index: number) => (
            <React.Fragment key={$index}>
              <button onClick={pt?.select} style={css(`height:30px;padding:0 12px;border-radius:8px;border:none;cursor:pointer;font-family:var(--font-action);font-size:11px;font-weight:600;white-space:nowrap;flex-shrink:0;${pt?.style ?? ""}`)}>
                {pt?.label}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {list(V.kpis).map((k: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {k?.label}
                    </span>
                    <span style={css(k?.iconStyle)}>
                      <Icon name={k?.icon} size="12" />
                    </span>
                  </div>
                  <span dir="ltr" style={{ fontSize: "18px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {k?.value}
                  </span>
                  <span style={css(k?.changeStyle)}>
                    {k?.change}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.revenueAnalysis}
            </h3>
            <div style={{ display: "flex", alignItems: "flex-end", gap: "6px", height: "120px" }}>
              {list(V.revBars).map((bar: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", height: "100%", justifyContent: "flex-end" }}>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "10px", color: "var(--text-muted)" }}>
                      {bar?.value}
                    </span>
                    <div style={css(`width:100%;border-radius:3px 3px 0 0;background:var(--salis-gradient);${bar?.heightStyle ?? ""};min-height:3px`)} />
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {bar?.label}
                    </span>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.serviceBreakdown}
            </h3>
            {list(V.serviceBreakdown).map((sb: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                    <span style={{ color: "var(--text-body)" }}>
                      {sb?.label}
                    </span>
                    <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                      {sb?.pct}
                      {"%"}
                    </span>
                  </div>
                  <div style={{ height: "5px", borderRadius: "3px", background: "var(--surface-inset)" }}>
                    <div style={css(`height:100%;border-radius:3px;${sb?.barStyle ?? ""};width:${sb?.pct ?? ""}%`)} />
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.techPerformance}
            </h3>
            {list(V.techPerf).map((tp: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {tp?.initial}
                  </span>
                  <div style={{ flex: "1" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                      {tp?.name}
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                      {tp?.jobs}
                      {" "}
                      {V.t?.jobs}
                      {" · ★ "}
                      {tp?.rating}
                    </p>
                  </div>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {tp?.revenue}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ReportsAnalyticsMobile);
