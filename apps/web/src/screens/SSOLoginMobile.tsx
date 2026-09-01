/**
 * SSOLoginMobile — GENERATED from project/SSOLogin.Mobile.dc.html by tools/dc2tsx.mjs.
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

class SSOLoginMobile extends DCLogic<Props, any> {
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
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      domain:this.state.domain,setDomain:e=>this.setState({domain:e.target.value}),
      submit:e=>{e.preventDefault();this.navigate("/dashboard");},
      t:{title:t("SSO Login"),desc:t("Enter your credentials to access your account"),domain:t("Company Domain"),continueSso:t("Continue with SSO"),backToSignIn:t("Back to Sign In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="SSO-Login-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "340px", height: "340px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "2", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px", padding: "14px 16px" }}>
          <button onClick={V.toggleLang} aria-label="Toggle language" style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "8px 16px 24px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", padding: "24px", textAlign: "center" }}>
            {" "}
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "100px", height: "auto", marginBottom: "12px", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.15))" }} />
            {" "}
            <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "22px", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            {" "}
            <p style={{ margin: "8px 0 20px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
              {V.t?.desc}
            </p>
            {" "}
            <form onSubmit={V.submit} style={{ display: "flex", flexDirection: "column", gap: "16px", textAlign: "start" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                  {V.t?.domain}
                </label>
                <input dir="ltr" value={V.domain ?? ""} onChange={V.setDomain} placeholder="company.com" className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "15px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <button type="submit" style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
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

export default withScreenRuntime(SSOLoginMobile);
