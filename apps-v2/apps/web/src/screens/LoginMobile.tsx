/**
 * LoginMobile — GENERATED from project/Login.Mobile.dc.html by tools/dc2tsx.mjs.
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

class LoginMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,email:"",pw:"",show:false,remember:true,toast:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const toast=this.state.toast;
    return {
      rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{signIn:t("Sign In"),creds:t("Enter your credentials to access your account"),email:t("Email"),password:t("Password"),remember:t("Remember this device"),forgot:t("Forgot password?"),noAcct:t("Don't have an account?"),register:t("Register")},
      email:this.state.email,pw:this.state.pw,pwType:this.state.show?"text":"password",eyeIcon:this.state.show?"EyeOff":"Eye",
      setEmail:e=>this.setState({email:e.target.value}),setPw:e=>this.setState({pw:e.target.value}),
      toggleShow:()=>this.setState({show:!this.state.show}),
      remember:this.state.remember,toggleRemember:()=>this.setState({remember:!this.state.remember}),
      cbStyle:"width:18px;height:18px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .15s ease;"+(this.state.remember?"background:var(--salis-gradient);border:none;color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      submit:e=>{e.preventDefault();
        clearTimeout(this._tt);
        if(!this.state.email||!this.state.pw){
          this.setState({toast:{err:true,title:t("Error"),desc:t("Please fill in all fields")}});
          this._tt=setTimeout(()=>this.setState({toast:null}),3000);return;
        }
        this.setState({toast:{err:false,title:t("Success"),desc:t("Logged in successfully")}});
        setTimeout(()=>{this.navigate("/dashboard");},700);
      },
      hasToast:!!toast,toastTitle:toast?toast.title:"",toastDesc:toast?toast.desc:"",
      toastIcon:toast&&toast.err?"AlertCircle":"CheckCircle",
      toastIconStyle:"padding:6px;border-radius:8px;display:flex;flex-shrink:0;"+(toast&&toast.err?"background:rgba(249,115,22,.12);color:#F97316":"background:rgba(10,94,215,.12);color:var(--salis-blue)"),
      closeToast:()=>this.setState({toast:null})
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Login-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "340px", height: "340px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "280px", height: "280px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.1),transparent 65%)", filter: "blur(48px)" }} />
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
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: "-12px", background: "var(--salis-gradient)", borderRadius: "16px", filter: "blur(20px)", opacity: ".2" }} />
                <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "120px", height: "auto", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.15))" }} />
              </div>
              <div style={{ textAlign: "center" }}>
                <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "22px", color: "var(--text-heading)" }}>
                  {V.t?.signIn}
                </h2>
                <p style={{ margin: "6px 0 0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.t?.creds}
                </p>
              </div>
            </div>
            <form onSubmit={V.submit} style={{ background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", padding: "20px", display: "flex", flexDirection: "column", gap: "18px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <label htmlFor="email" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                  {V.t?.email}
                </label>
                <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <Icon name="Mail" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                  <input id="email" type="email" placeholder="your@email.com" value={V.email ?? ""} onChange={V.setEmail} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", fontFamily: "var(--font-action)", fontSize: "15px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <label htmlFor="pw" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                  {V.t?.password}
                </label>
                <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <Icon name="Lock" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                  <input id="pw" type={V.pwType} placeholder="••••••••" value={V.pw ?? ""} onChange={V.setPw} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", paddingInlineEnd: "44px", fontFamily: "var(--font-action)", fontSize: "15px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                  <button type="button" onClick={V.toggleShow} aria-label="Toggle password visibility" style={{ position: "absolute", insetInlineEnd: "12px", background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", padding: "0" }}>
                    <Icon name={V.eyeIcon} size="20" />
                  </button>
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                <button type="button" onClick={V.toggleRemember} style={{ display: "flex", alignItems: "center", gap: "8px", border: "none", background: "none", padding: "0", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-body)" }}>
                  <span style={css(V.cbStyle)}>
                    {V.remember ? (
                      <>
                        <Icon name="Check" size="12" strokeWidth={"3"} />
                      </>
                    ) : null}
                  </span>
                  <span>
                    {V.t?.remember}
                  </span>
                </button>
                <a href={"/forgot-password"} style={{ fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  {V.t?.forgot}
                </a>
              </div>
              <button type="submit" style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                {V.t?.signIn}
              </button>
              <p style={{ margin: "0", textAlign: "center", fontSize: "13px", fontFamily: "var(--font-action)", color: "var(--text-muted)" }}>
                {V.t?.noAcct}
                {" "}
                <a href={"/onboarding"} style={{ fontWeight: "600" }}>
                  {V.t?.register}
                </a>
              </p>
            </form>
          </div>
        </div>
        {V.hasToast ? (
          <>
            <div style={{ position: "fixed", bottom: "16px", left: "16px", right: "16px", zIndex: "100", display: "flex", alignItems: "flex-start", gap: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px 16px", boxShadow: "var(--shadow-lg)", animation: "fadeUp .25s ease" }}>
              <span style={css(V.toastIconStyle)}>
                <Icon name={V.toastIcon} size="18" />
              </span>
              <div style={{ flex: "1" }}>
                <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.toastTitle}
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                  {V.toastDesc}
                </p>
              </div>
              <button onClick={V.closeToast} aria-label="Dismiss" style={{ border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", padding: "0", display: "flex" }}>
                <Icon name="X" size="14" />
              </button>
            </div>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(LoginMobile);
