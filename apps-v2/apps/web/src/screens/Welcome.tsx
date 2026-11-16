/**
 * Welcome — GENERATED from project/Welcome.dc.html by tools/dc2tsx.mjs.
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

class Welcome extends DCLogic<Props, any> {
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
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",langLabel:lang==="ar"?"English":"عربي",
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{welcome:t("Welcome to SALIS AUTO"),tagline:t("Integrated automotive workshop management system"),getStarted:t("Get Started")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Welcome" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(249,115,22,.06),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "absolute", top: "16px", insetInlineEnd: "16px", zIndex: "50" }}>
          <button onClick={V.toggleLang} style={{ height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px" }}>
            {V.langLabel}
          </button>
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px", textAlign: "center", maxWidth: "420px", padding: "16px", animation: "fadeUp .3s ease" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "140px", height: "auto" }} />
          <div>
            <h1 style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.welcome}
            </h1>
            <p style={{ margin: "10px 0 0", fontFamily: "var(--font-action)", fontSize: "15px", color: "var(--text-muted)" }}>
              {V.t?.tagline}
            </p>
          </div>
          <a href={"/login"} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
            {V.t?.getStarted}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Welcome);
