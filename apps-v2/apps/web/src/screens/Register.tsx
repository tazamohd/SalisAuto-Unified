/**
 * Register — GENERATED from project/Register.dc.html by tools/dc2tsx.mjs.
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

class Register extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},name:"",email:"",phone:"",pw:""};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    return {rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      name:this.state.name,setName:e=>this.setState({name:e.target.value}),
      email:this.state.email,setEmail:e=>this.setState({email:e.target.value}),
      phone:this.state.phone,setPhone:e=>this.setState({phone:e.target.value}),
      pw:this.state.pw,setPw:e=>this.setState({pw:e.target.value}),
      submit:e=>{e.preventDefault();this.navigate("/role-selection");},
      t:{title:t("Register"),fullName:t("Full Name"),email:t("Email"),phone:t("Phone"),password:t("Password"),register:t("Register"),haveAcct:t("Don't have an account?"),signIn:t("Sign In")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Register" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "24px 0", boxSizing: "border-box" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ width: "100%", maxWidth: "460px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "24px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
              <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "110px", height: "auto" }} />
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
                {V.t?.title}
              </h2>
            </div>
            <form onSubmit={V.submit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.fullName}
                </label>
                <input value={V.name ?? ""} onChange={V.setName} style={{ height: "46px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.email}
                </label>
                <input type="email" value={V.email ?? ""} onChange={V.setEmail} placeholder="your@email.com" style={{ height: "46px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.phone}
                </label>
                <input dir="ltr" value={V.phone ?? ""} onChange={V.setPhone} placeholder="+966 5X XXX XXXX" style={{ height: "46px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.password}
                </label>
                <input type="password" value={V.pw ?? ""} onChange={V.setPw} placeholder="••••••••" style={{ height: "46px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <button type="submit" style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", whiteSpace: "nowrap", boxSizing: "border-box" }}>
                {V.t?.register}
              </button>
              <p style={{ margin: "0", textAlign: "center", fontSize: "14px", fontFamily: "var(--font-action)", color: "var(--text-muted)" }}>
                {V.t?.haveAcct}
                {" "}
                <a href={"/login"} style={{ fontWeight: "600" }}>
                  {V.t?.signIn}
                </a>
              </p>
            </form>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Register);
