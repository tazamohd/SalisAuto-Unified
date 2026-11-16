/**
 * BiometricSetup — GENERATED from project/BiometricSetup.dc.html by tools/dc2tsx.mjs.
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

class BiometricSetup extends DCLogic<Props, any> {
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
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",t:{title:t("Biometric Setup")||"Biometric Setup",desc:t("Use your fingerprint or face to sign in faster")||"Use your fingerprint or face to sign in faster",enable:t("Continue"),skip:t("Skip for now")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Biometric-Setup" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", textAlign: "center", maxWidth: "360px", padding: "16px", animation: "fadeUp .3s ease" }}>
          <span style={{ display: "inline-flex", padding: "22px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", animation: "pulse 2s ease-in-out infinite" }}>
            <Icon name="Fingerprint" size="40" />
          </span>
          <h1 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h1>
          <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
            {V.t?.desc}
          </p>
          <a href={"/dashboard"} style={{ marginTop: "8px", width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
            {V.t?.enable}
          </a>
          <a href={"/dashboard"} style={{ fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
            {V.t?.skip}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(BiometricSetup);
