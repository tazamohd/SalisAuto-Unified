/**
 * Error404 — GENERATED from project/Error404.dc.html by tools/dc2tsx.mjs.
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

class Error404 extends DCLogic<Props, any> {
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
    return{rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",goBack:()=>history.back(),
      t:{title:lang==="ar"?"الصفحة غير موجودة":"Page Not Found",desc:lang==="ar"?"الصفحة التي تبحث عنها غير موجودة أو تم نقلها":"The page you're looking for doesn't exist or has been moved.",
        goHome:t("Go to Dashboard"),goBack:lang==="ar"?"الرجوع":"Go Back"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Error-404" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px" }}>
        <div style={{ position: "absolute", inset: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.06),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px", textAlign: "center", maxWidth: "400px", animation: "fadeUp .3s ease" }}>
          <div style={{ animation: "float 4s ease-in-out infinite" }}>
            <span style={{ fontSize: "120px", fontFamily: "var(--font-display)", fontWeight: "900", lineHeight: "1", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent", filter: "drop-shadow(0 4px 20px rgba(10,94,215,.2))" }}>
              404
            </span>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "14px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <a href={"/dashboard"} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "48px", padding: "0 20px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Home" size="16" />
              {V.t?.goHome}
            </a>
            <button onClick={V.goBack} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "48px", padding: "0 20px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer" }}>
              <Icon name="ArrowLeft" size="16" />
              {V.t?.goBack}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Error404);
