/**
 * UnauthorizedMobile — GENERATED from project/Unauthorized.Mobile.dc.html by tools/dc2tsx.mjs.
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

class UnauthorizedMobile extends DCLogic<Props, any> {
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
    return{rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      t:{title:t("Unauthorized"),desc:t("You don't have permission to access this page."),goDash:t("Go to Dashboard"),
        switchAccount:lang==="ar"?"تبديل الحساب":"Switch Account",requiredRole:lang==="ar"?"صلاحية مطلوبة: مدير":"Required: Admin Role",
        currentRole:lang==="ar"?"صلاحيتك الحالية: فني":"Your role: Technician",denied:lang==="ar"?"مرفوض":"Denied"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Unauthorized-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "16px" }}>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", textAlign: "center", width: "100%", animation: "fadeUp .3s ease" }}>
          <div style={{ position: "relative", width: "100px", height: "100px", animation: "float 3s ease-in-out infinite" }}>
            <div style={{ position: "absolute", inset: "8px", borderRadius: "16px", background: "rgba(10,94,215,.06)", transform: "rotate(-6deg)" }} />
            <div style={{ position: "absolute", inset: "4px", borderRadius: "16px", background: "rgba(10,94,215,.1)", transform: "rotate(3deg)" }} />
            <div style={{ position: "absolute", inset: "0", borderRadius: "16px", background: "var(--surface-card)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                <Icon name="ShieldOff" size="26" style={{ color: "var(--salis-blue)" }} />
                <span style={{ fontFamily: "var(--font-display)", fontSize: "22px", fontWeight: "900", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                  403
                </span>
              </div>
            </div>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontSize: "13px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", width: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
              <Icon name="Shield" size="16" />
            </span>
            <div style={{ flex: "1", textAlign: "start" }}>
              <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.t?.requiredRole}
              </p>
              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                {V.t?.currentRole}
              </p>
            </div>
            <span style={{ padding: "3px 8px", borderRadius: "9999px", background: "rgba(249,115,22,.1)", color: "#F97316", fontSize: "10px", fontWeight: "600" }}>
              {V.t?.denied}
            </span>
          </div>
          <div style={{ display: "flex", gap: "10px", width: "100%" }}>
            <a href={"/dashboard"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "50px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Home" size="16" />
              {V.t?.goDash}
            </a>
            <a href={"/login"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "50px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", textDecoration: "none" }}>
              <Icon name="LogIn" size="16" />
              {V.t?.switchAccount}
            </a>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UnauthorizedMobile);
