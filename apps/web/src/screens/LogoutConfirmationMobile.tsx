/**
 * LogoutConfirmationMobile — GENERATED from project/LogoutConfirmation.Mobile.dc.html by tools/dc2tsx.mjs.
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

class LogoutConfirmationMobile extends DCLogic<Props, any> {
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
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("Confirm Logout"),desc:t("Are you sure you want to log out?"),cancel:t("Cancel"),logout:t("Logout")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Logout-Confirmation-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(11,31,59,.5)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ width: "100%", padding: "16px", animation: "fadeUp .2s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", padding: "24px", textAlign: "center" }}>
            <span style={{ display: "inline-flex", padding: "14px", borderRadius: "50%", background: "rgba(249,115,22,.1)", color: "#F97316", marginBottom: "14px" }}>
              <Icon name="LogOut" size="26" />
            </span>
            <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <p style={{ margin: "8px 0 24px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
            <div style={{ display: "flex", gap: "10px" }}>
              <a href={"/dashboard"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "50px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "15px", textDecoration: "none" }}>
                {V.t?.cancel}
              </a>
              <a href={"/login"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "50px", borderRadius: "8px", border: "none", background: "var(--salis-orange)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none" }}>
                {V.t?.logout}
              </a>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LogoutConfirmationMobile);
