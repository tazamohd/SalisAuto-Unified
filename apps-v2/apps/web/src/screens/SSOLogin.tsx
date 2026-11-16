/**
 * SSOLogin — GENERATED from project/SSOLogin.dc.html by tools/dc2tsx.mjs.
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

class SSOLogin extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},domain:""};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      domain:this.state.domain,setDomain:e=>this.setState({domain:e.target.value}),
      submit:e=>{e.preventDefault();this.navigate("/dashboard");},
      t:{title:t("SSO Login"),desc:t("Enter your credentials to access your account"),domain:t("Company Domain"),continueSso:t("Continue with SSO"),backToSignIn:t("Back to Sign In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="SSO-Login" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ width: "100%", maxWidth: "420px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "24px", textAlign: "center" }}>
            {" "}
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "110px", height: "auto", marginBottom: "12px" }} />
            {" "}
            <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            {" "}
            <p style={{ margin: "8px 0 20px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
            {" "}
            <form onSubmit={V.submit} style={{ display: "flex", flexDirection: "column", gap: "16px", textAlign: "start" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.domain}
                </label>
                <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <input dir="ltr" value={V.domain ?? ""} onChange={V.setDomain} placeholder="company.com" style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
              </div>
              <button type="submit" style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
                {V.t?.continueSso}
              </button>
            </form>
            {" "}
            <a href={"/login"} style={{ display: "block", marginTop: "16px", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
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

export default withScreenRuntime(SSOLogin);
