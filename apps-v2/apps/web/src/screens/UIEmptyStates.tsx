/**
 * UIEmptyStates — GENERATED from project/UI.EmptyStates.dc.html by tools/dc2tsx.mjs.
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


type Props = { [key: string]: any } & ScreenRuntime;

class UIEmptyStates extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const tagA=pill("rgba(10,94,215,.1)","#0A5ED7"),tagB=pill("rgba(249,115,22,.1)","#F97316"),tagC=pill("rgba(100,116,139,.1)","#64748B");
const states=[
 {tag:t("First run"),tagStyle:tagA,when:t("Workshop has no job cards yet"),icon:"ClipboardList",iconBg:"rgba(10,94,215,.09)",iconFg:"#0A5ED7",
  title:t("No job cards yet"),body:t("Job cards appear here once a vehicle is checked in. Start with a walk-in or convert an approved estimate."),
  hasPrimary:true,primary:t("New Job Card"),primaryIcon:"Plus",hasSecondary:true,secondary:t("Import from CSV")},
 {tag:t("No results"),tagStyle:tagC,when:t("Search or filter returned nothing"),icon:"SearchX",iconBg:"rgba(100,116,139,.1)",iconFg:"#64748B",
  title:t("No matches found"),body:t("No records match your search and filters. Try a shorter term, or clear the filters to see everything."),
  hasPrimary:true,primary:t("Clear Filters"),primaryIcon:"FilterX",hasSecondary:false,secondary:""},
 {tag:t("First run"),tagStyle:tagA,when:t("No customers registered"),icon:"Users",iconBg:"rgba(11,179,255,.1)",iconFg:"#0BB3FF",
  title:t("No customers yet"),body:t("Add your first customer to start booking appointments and issuing invoices. You can also import an existing list."),
  hasPrimary:true,primary:t("Add Customer"),primaryIcon:"UserPlus",hasSecondary:true,secondary:t("Import from CSV")},
 {tag:t("Cleared"),tagStyle:tagA,when:t("Everything is handled"),icon:"CheckCircle",iconBg:"rgba(10,94,215,.09)",iconFg:"#0A5ED7",
  title:t("All caught up"),body:t("No pending approvals or overdue items. New requests will show up here as they arrive."),
  hasPrimary:false,primary:"",primaryIcon:"Plus",hasSecondary:true,secondary:t("View History")},
 {tag:t("Blocked"),tagStyle:tagB,when:t("Integration not connected"),icon:"PlugZap",iconBg:"rgba(249,115,22,.1)",iconFg:"#F97316",
  title:t("Connect ZATCA to continue"),body:t("E-invoices cannot be issued until the ZATCA integration is connected and your VAT number is verified."),
  hasPrimary:true,primary:t("Connect"),primaryIcon:"Plug",hasSecondary:true,secondary:t("Learn More")},
 {tag:t("Error"),tagStyle:tagB,when:t("Data could not be loaded"),icon:"CloudOff",iconBg:"rgba(249,115,22,.1)",iconFg:"#F97316",
  title:t("Couldn't load reports"),body:t("The request timed out. Your data is safe — retry, or check the service status if this keeps happening."),
  hasPrimary:true,primary:t("Retry"),primaryIcon:"RefreshCw",hasSecondary:true,secondary:t("Service Status")}
];
const extra={states,t:{title:t("Empty States"),sub:t("Six states every list and detail screen needs: first run, no search results, all-clear, blocked by setup, and load failure. Each pairs one clear sentence with the action that resolves it.")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Empty States" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
            <span style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            {V.t?.title}
          </span>
          <div style={{ flex: "1" }} />
          <button onClick={V.toggleLang} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <p style={{ margin: "-14px 0 0", fontSize: "14px", color: "var(--text-muted)", maxWidth: "640px", textWrap: "pretty" }}>
            {V.t?.sub}
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "24px" }}>
            {list(V.states).map((s: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                  <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={css(s?.tagStyle)}>
                      {s?.tag}
                    </span>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      {s?.when}
                    </span>
                  </div>
                  <div style={{ padding: "44px 32px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px", textAlign: "center" }}>
                    <span style={css(`width:64px;height:64px;border-radius:50%;background:${s?.iconBg ?? ""};color:${s?.iconFg ?? ""};display:flex;align-items:center;justify-content:center`)}>
                      <Icon name={s?.icon} size="28" />
                    </span>
                    <div>
                      <h3 style={{ margin: "0", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {s?.title}
                      </h3>
                      <p style={{ margin: "6px auto 0", fontSize: "13px", color: "var(--text-muted)", maxWidth: "300px", lineHeight: "1.6", textWrap: "pretty" }}>
                        {s?.body}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginTop: "2px" }}>
                      {s?.hasSecondary ? (
                        <>
                          <button style={{ height: "38px", padding: "0 16px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                            {s?.secondary}
                          </button>
                        </>
                      ) : null}
                      {s?.hasPrimary ? (
                        <>
                          <button style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "38px", padding: "0 17px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                            <Icon name={s?.primaryIcon} size="15" />
                            {s?.primary}
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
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

export default withScreenRuntime(UIEmptyStates);
