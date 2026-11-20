/**
 * UILoadingStates — GENERATED from project/UI.LoadingStates.dc.html by tools/dc2tsx.mjs.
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

class UILoadingStates extends DCLogic<Props, any> {
state={dark:null,lang:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){
const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const n=k=>Array.from({length:k},(_,i)=>String(i));
const bars=[{label:t("Importing customers"),pct:"72"},{label:t("Syncing ZATCA invoices"),pct:"45"},{label:t("Generating report"),pct:"88"}];
const extra={three:n(3),four:n(4),five:n(5),six:n(6),bars,
 t:{title:t("Loading States"),sub:t("Skeletons mirror the shape of the content they replace, so layout never jumps when data lands. Progress is linear and determinate wherever the percentage is known."),
 rule:t("Brand rule: loading is always a linear bar or a pulse skeleton — never a spinner."),
 pageLoad:t("Page load"),tableLoad:t("Table load"),determinate:t("Determinate progress"),inlineBusy:t("Inline busy states"),cardLoad:t("List load"),saving:t("Saving…")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
 toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
 toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Loading States" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ padding: "12px 16px", borderRadius: "11px", background: "rgba(10,94,215,.05)", border: "1px solid rgba(10,94,215,.2)", display: "flex", alignItems: "center", gap: "9px" }}>
            <Icon name="Info" size="15" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
            <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
              {V.t?.rule}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: "24px" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.pageLoad}
                </h3>
              </div>
              <div style={{ height: "3px", background: "rgba(10,94,215,.1)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: "34%", background: "var(--salis-gradient)", animation: "indeterminate 1.5s ease-in-out infinite" }} />
              </div>
              <div style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div className={"sk"} style={{ width: "44px", height: "44px", borderRadius: "12px" }} />
                  <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "7px" }}>
                    <div className={"sk"} style={{ width: "46%", height: "13px" }} />
                    <div className={"sk"} style={{ width: "28%", height: "11px" }} />
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "10px" }}>
                  {list(V.four).map((n: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ padding: "13px", borderRadius: "11px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                        <div className={"sk"} style={{ width: "62%", height: "10px" }} />
                        <div className={"sk"} style={{ width: "44%", height: "20px" }} />
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div className={"sk"} style={{ width: "100%", height: "132px", borderRadius: "11px" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.tableLoad}
                </h3>
              </div>
              <div style={{ padding: "0" }}>
                <div style={{ display: "flex", gap: "16px", padding: "12px 18px", borderBottom: "1px solid var(--border-default)" }}>
                  {list(V.five).map((n: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div className={"sk"} style={{ flex: "1", height: "10px" }} />
                    </React.Fragment>
                  ))}
                </div>
                {list(V.six).map((n: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", gap: "16px", padding: "14px 18px", borderBottom: "1px solid var(--border-default)" }}>
                      <div className={"sk"} style={{ flex: "1", height: "12px" }} />
                      <div className={"sk"} style={{ flex: "1", height: "12px" }} />
                      <div className={"sk"} style={{ flex: "1", height: "12px" }} />
                      <div className={"sk"} style={{ flex: "1", height: "12px" }} />
                      <div className={"sk"} style={{ flex: "1", height: "12px" }} />
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "24px" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "16px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.determinate}
              </h3>
              {list(V.bars).map((b: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "5px" }}>
                      <span style={{ color: "var(--text-body)" }}>
                        {b?.label}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--salis-blue)" }}>
                        {b?.pct}
                        {"%"}
                      </span>
                    </div>
                    <div style={{ height: "7px", background: "rgba(10,94,215,.09)", borderRadius: "9999px", overflow: "hidden" }}>
                      <div style={css(`height:100%;width:${b?.pct ?? ""}%;background:var(--salis-gradient);border-radius:9999px`)} />
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "14px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.inlineBusy}
              </h3>
              <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "9px", height: "42px", border: "none", borderRadius: "9px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", opacity: ".75", cursor: "progress" }}>
                <span style={{ width: "15px", height: "15px", borderRadius: "3px", background: "rgba(255,255,255,.35)", animation: "pulseSoft 1.2s ease-in-out infinite" }} />
                {V.t?.saving}
              </button>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <span style={{ width: "22px", height: "22px", borderRadius: "6px", background: "rgba(10,94,215,.14)", animation: "pulseSoft 1.2s ease-in-out infinite", flexShrink: "0" }} />
                <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "5px" }}>
                  <div className={"sk"} style={{ width: "58%", height: "10px" }} />
                  <div className={"sk"} style={{ width: "34%", height: "9px" }} />
                </div>
              </div>
              <div style={{ height: "3px", background: "rgba(10,94,215,.1)", borderRadius: "9999px", overflow: "hidden" }}>
                <div style={{ height: "100%", width: "30%", background: "var(--salis-gradient)", animation: "indeterminate 1.5s ease-in-out infinite" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "14px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.cardLoad}
              </h3>
              {list(V.three).map((n: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ padding: "13px", borderRadius: "11px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "11px" }}>
                    <div className={"sk"} style={{ width: "32px", height: "32px", borderRadius: "50%" }} />
                    <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div className={"sk"} style={{ width: "54%", height: "11px" }} />
                      <div className={"sk"} style={{ width: "32%", height: "9px" }} />
                    </div>
                    <div className={"sk"} style={{ width: "52px", height: "11px" }} />
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UILoadingStates);
