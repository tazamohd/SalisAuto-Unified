/**
 * ForgotPassword — GENERATED from project/ForgotPassword.dc.html by tools/dc2tsx.mjs.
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

class ForgotPassword extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},email:"",sent:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      email:this.state.email,setEmail:e=>this.setState({email:e.target.value}),
      sent:this.state.sent,notSent:!this.state.sent,
      submit:e=>{e.preventDefault();if(this.state.email)this.setState({sent:true});},
      t:{reset:t("Reset Password"),willSend:t("We'll send a reset link to your email"),email:t("Email"),sendLink:t("Send Reset Link"),backToSignIn:t("Back to Sign In"),checkEmail:t("Check your email"),sentDesc:t("We sent a password reset link to your email address")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Forgot-Password" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ width: "100%", maxWidth: "420px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "24px" }}>
            {" "}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
              <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "120px", height: "auto" }} />
              {V.sent ? (
                <>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)", textAlign: "center" }}>
                    {V.t?.checkEmail}
                  </h2>
                  <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)", textAlign: "center" }}>
                    {V.t?.sentDesc}
                  </p>
                </>
              ) : null}
              {V.notSent ? (
                <>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)", textAlign: "center" }}>
                    {V.t?.reset}
                  </h2>
                  <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)", textAlign: "center" }}>
                    {V.t?.willSend}
                  </p>
                </>
              ) : null}
            </div>
            {" "}
            {V.notSent ? (
              <>
                <form onSubmit={V.submit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      {V.t?.email}
                    </label>
                    <input type="email" placeholder="your@email.com" value={V.email ?? ""} onChange={V.setEmail} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  </div>
                  <button type="submit" style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
                    {V.t?.sendLink}
                  </button>
                </form>
              </>
            ) : null}
            {" "}
            <a href={"/login"} style={{ display: "block", textAlign: "center", marginTop: "16px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
              {V.t?.backToSignIn}
            </a>
            {" "}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ForgotPassword);
