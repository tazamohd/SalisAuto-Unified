/**
 * HRPayrollMobile — GENERATED from project/HRPayroll.Mobile.dc.html by tools/dc2tsx.mjs.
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

class HRPayrollMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},tab:"employees"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const tab=this.state.tab;
    const tabs=[["employees",t("Employee Directory")],["payroll",t("Payroll")],["attendance",t("Attendance")]].map(([id,label])=>({label,select:()=>this.setState({tab:id}),style:tab===id?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);color:var(--text-body)"}));
    const pill=(bg,fg)=>"font-size:9px;font-weight:600;padding:2px 6px;border-radius:9999px;background:"+bg+";color:"+fg;
    const hrStats=[
      {icon:"Users",label:t("Total"),value:"12",iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"UserCheck",label:t("Present"),value:"9",iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Clock",label:t("On Leave"),value:"2",iconStyle:"padding:8px;border-radius:8px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"DollarSign",label:t("Payroll"),value:"38.7K",iconStyle:"padding:8px;border-radius:8px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"}
    ];
    const employees=[
      {name:"Yousef Al-Otaibi",initial:"Y",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 6,500"},
      {name:"Bandar Al-Qahtani",initial:"B",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 6,200"},
      {name:"Faisal Al-Harbi",initial:"F",dept:t("Workshop"),position:t("Technician"),status:t("On Leave"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),salary:"SAR 5,800"},
      {name:"Nasser Al-Dosari",initial:"N",dept:t("Workshop"),position:t("Technician"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 5,500"},
      {name:"Khalid Al-Amri",initial:"K",dept:t("Administration"),position:t("Manager"),status:t("Present"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),salary:"SAR 12,000"},
      {name:"Layla Al-Sulaiman",initial:"L",dept:t("Accounting"),position:t("Service Advisor"),status:t("On Leave"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),salary:"SAR 7,500"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      tabs,hrStats,employees,t:{hrPayroll:t("HR & Payroll")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="HR-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/dashboard"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.hrPayroll}
            </h1>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button style={{ width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(10,94,215,.3)" }}>
            <Icon name="Plus" size="18" />
          </button>
        </div>
        <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", gap: "6px", overflowX: "auto", background: "var(--surface-card)" }}>
          {list(V.tabs).map((tb: any, $index: number) => (
            <React.Fragment key={$index}>
              <button onClick={tb?.select} style={css(`height:32px;padding:0 14px;border-radius:8px;border:none;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:600;white-space:nowrap;flex-shrink:0;${tb?.style ?? ""}`)}>
                {tb?.label}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div style={{ padding: "12px 16px 0", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          {list(V.hrStats).map((s: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={css(s?.iconStyle)}>
                  <Icon name={s?.icon} size="14" />
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                    {s?.label}
                  </p>
                  <p style={{ margin: "1px 0 0", fontSize: "16px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {s?.value}
                  </p>
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "12px 16px 16px", display: "flex", flexDirection: "column", gap: "10px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.employees).map((e: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                  {e?.initial}
                </span>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {e?.name}
                  </p>
                  <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {e?.dept}
                    {" · "}
                    {e?.position}
                  </p>
                </div>
                <div style={{ textAlign: "end" }}>
                  <span style={css(e?.statusStyle)}>
                    {e?.status}
                  </span>
                  <p dir="ltr" style={{ margin: "3px 0 0", fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {e?.salary}
                  </p>
                </div>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(HRPayrollMobile);
