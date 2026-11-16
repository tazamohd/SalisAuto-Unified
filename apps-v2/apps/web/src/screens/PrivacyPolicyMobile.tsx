/**
 * PrivacyPolicyMobile — GENERATED from project/PrivacyPolicy.Mobile.dc.html by tools/dc2tsx.mjs.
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

class PrivacyPolicyMobile extends DCLogic<Props, any> {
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
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",paragraphs,
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("Privacy Policy"),close:t("Continue")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Privacy-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "relative", zIndex: "2", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px", padding: "14px 16px" }}>
          <button onClick={V.toggleLang} aria-label="Toggle language" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", padding: "0 16px 16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease", minHeight: "0" }}>
          <div style={{ flex: "1", display: "flex", flexDirection: "column", background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", minHeight: "0" }}>
            <div style={{ padding: "16px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px", flexShrink: "0" }}>
              <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(11,179,255,.12)", color: "#0BB3FF", display: "flex" }}>
                <Icon name="Shield" size="18" />
              </span>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "18px", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h2>
            </div>
            <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", color: "var(--text-body)", fontSize: "14px", lineHeight: "1.7", WebkitOverflowScrolling: "touch" }}>
              {list(V.paragraphs).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <p style={{ margin: "0" }}>
                    {p}
                  </p>
                </React.Fragment>
              ))}
            </div>
            <div style={{ padding: "14px 16px", borderTop: "1px solid var(--border-default)", flexShrink: "0" }}>
              <a href={"/login"} style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "50px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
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

export default withScreenRuntime(PrivacyPolicyMobile);
