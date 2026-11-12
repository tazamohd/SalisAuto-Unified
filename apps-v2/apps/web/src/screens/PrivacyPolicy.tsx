/**
 * PrivacyPolicy — GENERATED from project/PrivacyPolicy.dc.html by tools/dc2tsx.mjs.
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

class PrivacyPolicy extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const paragraphs=Array.from({length:6},(_,i)=>t("Privacy Policy")+" — section "+(i+1)+". "+t("Integrated automotive workshop management system")+".");
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",paragraphs,t:{title:t("Privacy Policy"),close:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Privacy-Policy" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px", boxSizing: "border-box" }}>
        <div style={{ width: "100%", maxWidth: "640px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", display: "flex", flexDirection: "column", maxHeight: "80vh" }}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(11,179,255,.12)", color: "#0BB3FF", display: "flex" }}>
                <Icon name="Shield" size="18" />
              </span>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "18px", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h2>
            </div>
            <div style={{ padding: "20px 24px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "14px", color: "var(--text-body)", fontSize: "14px", lineHeight: "1.7" }}>
              {list(V.paragraphs).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <p style={{ margin: "0" }}>
                    {p}
                  </p>
                </React.Fragment>
              ))}
            </div>
            <div style={{ padding: "16px 24px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end" }}>
              <a href={"/login"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", height: "40px", padding: "0 20px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", flexShrink: "0" }}>
                {V.t?.close}
              </a>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(PrivacyPolicy);
