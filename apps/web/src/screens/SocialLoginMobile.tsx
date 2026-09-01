/**
 * SocialLoginMobile — GENERATED from project/SocialLogin.Mobile.dc.html by tools/dc2tsx.mjs.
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

class SocialLoginMobile extends DCLogic<Props, any> {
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
    const rtl=lang==="ar";const chev=rtl?"ChevronLeft":"ChevronRight";
    const providers=[
      {icon:"Chrome",label:t("Continue with")+" Google",iconStyle:"background:rgba(10,94,215,.08);color:#0A5ED7",chev},
      {icon:"Apple",label:t("Continue with")+" Apple",iconStyle:"background:rgba(11,31,59,.08);color:#0B1F3B",chev},
      {icon:"Building2",label:t("Continue with")+" Microsoft",iconStyle:"background:rgba(11,179,255,.08);color:#0BB3FF",chev}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",providers,themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{signIn:t("Sign In"),chooseProvider:rtl?"اختر طريقة تسجيل الدخول":"Choose how to sign in",or:rtl?t("or"):"OR",emailSignIn:t("Sign in with Email"),ssoLink:t("Use SSO instead")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Social-Login-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "340px", height: "340px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.12),transparent 65%)", filter: "blur(48px)" }} />
        </div>
        <div style={{ position: "relative", zIndex: "2", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px", padding: "14px 16px" }}>
          <button onClick={V.toggleLang} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "36px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", justifyContent: "center", padding: "8px 16px 24px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "color-mix(in srgb,var(--surface-card) 92%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "14px", boxShadow: "var(--shadow-lg)", padding: "24px", display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: "-8px", background: "var(--salis-gradient)", borderRadius: "12px", filter: "blur(12px)", opacity: ".2" }} />
                <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "100px", height: "auto" }} />
              </div>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
                {V.t?.signIn}
              </h2>
              <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.chooseProvider}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {list(V.providers).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "10px", height: "52px", padding: "0 14px", borderRadius: "10px", border: "1.5px solid var(--border-default)", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", color: "var(--text-body)", background: "var(--surface-card)" }}>
                    <span style={css(`width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;${p?.iconStyle ?? ""}`)}>
                      <Icon name={p?.icon} size="16" />
                    </span>
                    <span style={{ flex: "1", textAlign: "start" }}>
                      {p?.label}
                    </span>
                    <Icon name={p?.chev} size="14" style={{ color: "var(--text-muted)" }} />
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ flex: "1", height: "1px", background: "var(--border-default)" }} />
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.or}
              </span>
              <span style={{ flex: "1", height: "1px", background: "var(--border-default)" }} />
            </div>
            <a href={"/login"} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "50px", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Mail" size="16" />
              {V.t?.emailSignIn}
            </a>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
              <Icon name="Building2" size="13" style={{ color: "var(--text-muted)" }} />
              <a href={"/ssologin"} style={{ fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                {V.t?.ssoLink}
              </a>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(SocialLoginMobile);
