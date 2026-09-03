/**
 * OTPVerification — GENERATED from project/OTPVerification.dc.html by tools/dc2tsx.mjs.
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

class OTPVerification extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},codes:["","","","","",""]};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const digits=this.state.codes.map((v,i)=>({val:v,set:e=>{const c=[...this.state.codes];c[i]=e.target.value.slice(-1);this.setState({codes:c});}}));
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",digits,
      verify:()=>this.navigate("/dashboard"),
      t:{title:t("OTP Verification"),desc:t("Enter the 6-digit code sent to"),verify:t("Verify"),noCode:t("Didn't receive a code?"),resend:t("Resend Code")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="OTP-Verification" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ width: "100%", maxWidth: "420px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "24px", textAlign: "center" }}>
            {" "}
            <span style={{ display: "inline-flex", padding: "14px", borderRadius: "50%", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", marginBottom: "14px" }}>
              <Icon name="MessageSquareText" size="26" />
            </span>
            {" "}
            <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            {" "}
            <p style={{ margin: "8px 0 20px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
              {" "}
              <span dir="ltr" style={{ color: "var(--text-heading)", fontWeight: "600" }}>
                +966 55 •••• 471
              </span>
            </p>
            {" "}
            <div dir="ltr" style={{ display: "flex", gap: "8px", justifyContent: "center", marginBottom: "20px" }}>
              {list(V.digits).map((d: any, $index: number) => (
                <React.Fragment key={$index}>
                  <input value={d?.val ?? ""} onChange={d?.set} maxLength="1" style={{ width: "44px", height: "52px", textAlign: "center", fontSize: "20px", fontWeight: "700", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", color: "var(--text-primary)", outline: "none" }} />
                </React.Fragment>
              ))}
            </div>
            {" "}
            <button onClick={V.verify} style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
              {V.t?.verify}
            </button>
            {" "}
            <p style={{ margin: "16px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.noCode}
              {" "}
              <a href={"#"} style={{ fontWeight: "600" }}>
                {V.t?.resend}
              </a>
            </p>
            {" "}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(OTPVerification);
