/**
 * AccountLocked — GENERATED from project/AccountLocked.dc.html by tools/dc2tsx.mjs.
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

class AccountLocked extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},secs:1790};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));this._iv=setInterval(()=>this.setState(s=>({secs:Math.max(0,s.secs-1)})),1000);}
  componentWillUnmount(){clearInterval(this._iv);}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const m=Math.floor(this.state.secs/60),s=this.state.secs%60;
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      countdown:String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"),
      t:{title:t("Account Locked"),desc:t("Your account has been locked for security reasons."),contact:t("Contact Support"),
        backToLogin:t("Back to Sign In"),refLabel:lang==="ar"?"رقم المرجع":"Reference ID",attemptsLabel:lang==="ar"?"محاولات فاشلة":"Failed Attempts",
        unlockIn:lang==="ar"?"إلغاء القفل خلال":"Unlocks in"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Account-Locked" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", bottom: "-100px", right: "-100px", width: "500px", height: "500px", borderRadius: "50%", background: "radial-gradient(circle,rgba(249,115,22,.08),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", top: "-100px", left: "-100px", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.06),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "20px", textAlign: "center", maxWidth: "420px", padding: "16px", animation: "fadeUp .3s ease" }}>
          <div style={{ position: "relative", animation: "shake .5s ease .3s" }}>
            <div style={{ width: "96px", height: "96px", borderRadius: "24px", background: "rgba(249,115,22,.08)", border: "2px solid rgba(249,115,22,.15)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              <Icon name="Lock" size="36" style={{ color: "#F97316" }} />
              <div style={{ position: "absolute", top: "-6px", insetInlineEnd: "-6px", width: "24px", height: "24px", borderRadius: "50%", background: "var(--salis-orange)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "800", boxShadow: "0 2px 8px rgba(249,115,22,.4)" }}>
                !
              </div>
            </div>
          </div>
          <div>
            <h1 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "8px 0 0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)", lineHeight: "1.5" }}>
              {V.t?.desc}
            </p>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", width: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {V.t?.refLabel}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                <span dir="ltr">
                  LK-2026-4471
                </span>
              </span>
            </div>
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {V.t?.attemptsLabel}
              </span>
              <div style={{ display: "flex", gap: "4px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)" }} />
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)" }} />
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)" }} />
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)" }} />
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--salis-orange)" }} />
              </div>
            </div>
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px" }}>
              <span style={{ color: "var(--text-muted)" }}>
                {V.t?.unlockIn}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-orange)", animation: "pulse 1.5s ease-in-out infinite" }}>
                {V.countdown}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px", width: "100%" }}>
            <a href={"/login"} style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", height: "48px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", textDecoration: "none" }}>
              {V.t?.backToLogin}
            </a>
            <button style={{ flex: "1", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "48px", borderRadius: "8px", border: "none", background: "var(--salis-orange)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(249,115,22,.3)" }}>
              <Icon name="Headphones" size="16" />
              {V.t?.contact}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AccountLocked);
