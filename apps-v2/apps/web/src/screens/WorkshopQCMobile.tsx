/**
 * WorkshopQCMobile — GENERATED from project/WorkshopQC.Mobile.dc.html by tools/dc2tsx.mjs.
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

class WorkshopQCMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},checked:{"Repair Verified":true,"Fluids Topped":true,"Test Drive":false,"Cleaned":false,"Final Inspection":false,"Documentation":false}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const C=this.state.checked;
    const qcLabels=["Repair Verified","Fluids Topped","Test Drive","Cleaned","Final Inspection","Documentation"];
    const qcItems=qcLabels.map(label=>{const on=C[label];return{label:t(label==="Final Inspection"?"Quality Check":label==="Documentation"?"Documents Ready":label),checked:on,
      toggle:()=>this.setState(s=>({checked:{...s.checked,[label]:!on}})),
      cbStyle:"width:20px;height:20px;border-radius:4px;display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;border:none;"+(on?"background:var(--salis-gradient);color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      statusStyle:"font-size:10px;font-weight:600;padding:2px 8px;border-radius:9999px;"+(on?"background:rgba(10,94,215,.1);color:var(--salis-blue)":"background:var(--surface-inset);color:var(--text-muted)"),
      statusLabel:on?t("QC Pass"):t("Pending")};});
    const workItems=[{icon:"Wrench",label:t("Brake Pads (Front)"),cost:"SAR 535"},{icon:"Cog",label:t("Oil Filter (Toyota)"),cost:"SAR 270"},{icon:"SearchCheck",label:t("Multi-Point Inspection"),cost:"SAR 170"}];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      qcItems,workItems,approve:()=>this.navigate("/workshop-delivery"),
      t:{qualityControl:t("Quality Control"),qcChecklist:t("QC Checklist"),workSummary:t("Work Summary"),technician:rtl?"الفني المسؤول":"Assigned Technician",returnRepair:t("Return to Repair"),approveQC:t("Approve QC")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="QC-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/workshop-estimate"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.qualityControl}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              JC-A3F8B2C1
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="ClipboardCheck" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.qcChecklist}
              </h3>
            </div>
            {list(V.qcItems).map((q: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <button onClick={q?.toggle} style={css(q?.cbStyle)}>
                    {q?.checked ? (
                      <>
                        <Icon name="Check" size="12" strokeWidth={"3"} />
                      </>
                    ) : null}
                  </button>
                  <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                    {q?.label}
                  </span>
                  <span style={css(q?.statusStyle)}>
                    {q?.statusLabel}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="FileText" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.workSummary}
              </h3>
            </div>
            {list(V.workItems).map((w: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ padding: "4px", borderRadius: "6px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name={w?.icon} size="13" />
                  </span>
                  <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                    {w?.label}
                  </span>
                  <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {w?.cost}
                  </span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
              Y
            </span>
            <div style={{ flex: "1" }}>
              <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                Yousef Al-Otaibi
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.t?.technician}
              </p>
            </div>
            <span style={{ fontSize: "11px", color: "var(--salis-blue)", fontWeight: "600" }}>
              ★ 4.9
            </span>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--salis-orange)", borderRadius: "8px", background: "none", color: "var(--salis-orange)", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="RotateCcw" size="15" />
              {V.t?.returnRepair}
            </button>
            <button onClick={V.approve} style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="CheckCircle" size="15" />
              {V.t?.approveQC}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WorkshopQCMobile);
