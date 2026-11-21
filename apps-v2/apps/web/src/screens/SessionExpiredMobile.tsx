/**
 * SessionExpiredMobile — GENERATED from project/SessionExpired.Mobile.dc.html by tools/dc2tsx.mjs.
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

class SessionExpiredMobile extends DCLogic<Props, any> {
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
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",t:{title:t("Session Expired"),desc:t("Your session has expired. Please sign in again."),signIn:t("Sign In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Session-Expired-Mobile" className={V.rootClass} style={{ height: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "14px", textAlign: "center", padding: "24px", boxSizing: "border-box", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", animation: "fadeUp .3s ease" }}>
        <span style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "64px", height: "64px" }}>
          <svg width="64" height="64" style={{ position: "absolute", inset: "0", transform: "rotate(-90deg)" }}>
            <circle cx="32" cy="32" r="27" fill="none" stroke="rgba(11,179,255,.15)" strokeWidth="4" />
            <circle cx="32" cy="32" r="27" fill="none" stroke="#0BB3FF" strokeWidth="4" strokeLinecap="round" strokeDasharray="170" strokeDashoffset="50" />
          </svg>
          <Icon name="TimerOff" size="24" style={{ color: "#0BB3FF" }} />
        </span>
        <h1 style={{ margin: "0", fontSize: "19px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
          {V.t?.title}
        </h1>
        <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
          {V.t?.desc}
        </p>
        <a href={"/login"} style={{ marginTop: "8px", width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "46px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
          {V.t?.signIn}
        </a>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(SessionExpiredMobile);
