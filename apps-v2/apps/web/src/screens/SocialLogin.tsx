/**
 * SocialLogin — GENERATED from project/SocialLogin.dc.html by tools/dc2tsx.mjs.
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

class SocialLogin extends DCLogic<Props, any> {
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
      {icon:"Chrome",label:t("Continue with")+" Google",bg:"background:var(--surface-card)",iconStyle:"background:rgba(10,94,215,.08);color:#0A5ED7",hoverBorder:"#0A5ED7",hoverBg:"rgba(10,94,215,.04)",shadow:"rgba(10,94,215,.1)",chev},
      {icon:"Apple",label:t("Continue with")+" Apple",bg:"background:var(--surface-card)",iconStyle:"background:rgba(11,31,59,.08);color:#0B1F3B",hoverBorder:"#0B1F3B",hoverBg:"rgba(11,31,59,.04)",shadow:"rgba(11,31,59,.1)",chev},
      {icon:"Building2",label:t("Continue with")+" Microsoft",bg:"background:var(--surface-card)",iconStyle:"background:rgba(11,179,255,.08);color:#0BB3FF",hoverBorder:"#0BB3FF",hoverBg:"rgba(11,179,255,.04)",shadow:"rgba(11,179,255,.1)",chev}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",providers,
      t:{signIn:t("Sign In"),chooseProvider:rtl?"اختر طريقة تسجيل الدخول":"Choose how to sign in",or:rtl?t("or"):"OR",emailSignIn:t("Sign in with Email"),ssoLink:t("Use SSO instead")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Social-Login" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ width: "100%", maxWidth: "420px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={{ background: "color-mix(in srgb,var(--surface-card) 95%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "16px", boxShadow: "var(--shadow-lg)", padding: "28px", display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", inset: "-10px", background: "var(--salis-gradient)", borderRadius: "14px", filter: "blur(16px)", opacity: ".2" }} />
                <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "110px", height: "auto" }} />
              </div>
              <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "20px", color: "var(--text-heading)" }}>
                {V.t?.signIn}
              </h2>
              <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)" }}>
                {V.t?.chooseProvider}
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {list(V.providers).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button className={cx(undefined, pseudo("hover", `border-color:${p?.hoverBorder ?? ""};background:${p?.hoverBg ?? ""};transform:translateY(-1px);box-shadow:0 4px 12px ${p?.shadow ?? ""}`))} style={css(`display:flex;align-items:center;gap:12px;height:54px;padding:0 16px;border-radius:12px;border:1.5px solid var(--border-default);cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:14px;color:var(--text-body);transition:all .15s ease;${p?.bg ?? ""}`)}>
                    <span style={css(`width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;${p?.iconStyle ?? ""}`)}>
                      <Icon name={p?.icon} size="18" />
                    </span>
                    <span style={{ flex: "1", textAlign: "start" }}>
                      {p?.label}
                    </span>
                    <Icon name={p?.chev} size="16" style={{ color: "var(--text-muted)" }} />
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ flex: "1", height: "1px", background: "var(--border-default)" }} />
              <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: "500" }}>
                {V.t?.or}
              </span>
              <span style={{ flex: "1", height: "1px", background: "var(--border-default)" }} />
            </div>
            <a href={"/login"} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "50px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", whiteSpace: "nowrap", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Mail" size="16" />
              {V.t?.emailSignIn}
            </a>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }}>
              <Icon name="Building2" size="14" style={{ color: "var(--text-muted)" }} />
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

export default withScreenRuntime(SocialLogin);
