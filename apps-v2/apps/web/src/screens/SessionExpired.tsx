/**
 * SessionExpired — GENERATED from project/SessionExpired.dc.html by tools/dc2tsx.mjs.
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

class SessionExpired extends DCLogic<Props, any> {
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
    const now=new Date(),hh=String(now.getHours()).padStart(2,"0"),mm=String(now.getMinutes()).padStart(2,"0");
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",t:{title:t("Session Expired"),desc:t("Your session has expired. Please sign in again."),signIn:t("Sign In"),timedOutAt:(lang==="ar"?"انتهت الجلسة الساعة ":"Timed out at ")+hh+":"+mm}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Session-Expired" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", left: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.08),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", textAlign: "center", maxWidth: "380px", padding: "16px", animation: "fadeUp .3s ease" }}>
          <span style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center", width: "76px", height: "76px" }}>
            <svg width="76" height="76" style={{ position: "absolute", inset: "0", transform: "rotate(-90deg)" }}>
              <circle cx="38" cy="38" r="32" fill="none" stroke="rgba(11,179,255,.15)" strokeWidth="4" />
              <circle cx="38" cy="38" r="32" fill="none" stroke="#0BB3FF" strokeWidth="4" strokeLinecap="round" strokeDasharray="201" strokeDashoffset="60" />
            </svg>
            <Icon name="TimerOff" size="28" style={{ color: "#0BB3FF" }} />
          </span>
          <h1 style={{ margin: "0", fontSize: "22px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h1>
          <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
            {V.t?.desc}
          </p>
          <p style={{ margin: "0", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-faint)" }}>
            {V.t?.timedOutAt}
          </p>
          <a href={"/login"} style={{ marginTop: "8px", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "44px", padding: "0 24px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", textDecoration: "none", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap" }}>
            {V.t?.signIn}
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(SessionExpired);
