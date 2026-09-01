/**
 * Login — GENERATED from project/Login.dc.html by tools/dc2tsx.mjs.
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

class Login extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,email:"",pw:"",show:false,remember:true,toast:null,AR:{},ROLES:[],narrow:false,picked:null};
  componentDidMount(){
    import("@/dc/gms").then(m=>this.setState({AR:m.AR,ROLES:m.ROLES}));
    this._mq=window.matchMedia("(max-width:860px)");
    this._onMq=()=>this.setState({narrow:this._mq.matches});
    this._onMq(); this._mq.addEventListener("change",this._onMq);
  }
  componentWillUnmount(){ if(this._mq) this._mq.removeEventListener("change",this._onMq); }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const toast=this.state.toast;
    const picked=this.state.picked, DEMO_PW="Demo@1234";
    const DEST={supplier:"/supplier-portal",customer:"/customer-portal",technician:"/technician-portal",superadmin:"/super-admin",agent:"/call-center",procurement:"/procurement-portal"};
    return {
      rootClass:dark?"dark":"",dir:lang==="ar"?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:lang==="ar"?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=lang==="ar"?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{signIn:t("Sign In"),creds:t("Enter your credentials to access your account"),email:t("Email"),password:t("Password"),remember:t("Remember this device"),forgot:t("Forgot password?"),noAcct:t("Don't have an account?"),register:t("Register"),demoTitle:t("Quick access — pick a role"),demoSub:t("Click any role to fill the email and password above, then press Sign In. Each role carries its own permissions, data scope and approval limit."),demoNote:t("Demo accounts only · shared password")+": "+DEMO_PW+" · "+t("approval limits in SAR"),demoLimit:t("Limit")},
      email:this.state.email,pw:this.state.pw,pwType:this.state.show?"text":"password",eyeIcon:this.state.show?"EyeOff":"Eye",
      setEmail:e=>this.setState({email:e.target.value}),setPw:e=>this.setState({pw:e.target.value}),
      toggleShow:()=>this.setState({show:!this.state.show}),
      remember:this.state.remember,toggleRemember:()=>this.setState({remember:!this.state.remember}),
      cbStyle:"width:18px;height:18px;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .15s ease;"+(this.state.remember?"background:var(--salis-gradient);border:none;color:#fff":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:transparent"),
      submit:e=>{
        e.preventDefault();
        clearTimeout(this._tt);
        const em=this.state.email.trim().toLowerCase();
        if(!em||!this.state.pw){
          this.setState({toast:{err:true,title:t("Error"),desc:t("Please fill in all fields")}});
          this._tt=setTimeout(()=>this.setState({toast:null}),3200); return;
        }
        this.props.signIn({ email: em, password: this.state.pw })
          .then((session) => {
            const r = ((this.state.ROLES)||[]).find(x => x.id === session.user.role);
            this.setState({toast:{err:false,title:t("Signed in"),desc:(lang==="ar"?(r?r.demo.ar:session.user.name):session.user.name)+" · "+(r?(lang==="ar"?r.ar:r.label):session.user.role)}});
            // Brief pause so the confirmation toast is readable, as designed.
            setTimeout(() => { this.navigate(session.home || DEST[session.user.role] || "/dashboard"); }, 700);
          })
          .catch((err) => {
            this.setState({toast:{err:true,title:t("Sign in failed"),desc:err && err.message ? err.message : t("Pick a demo role to fill valid credentials.")}});
            this._tt=setTimeout(()=>this.setState({toast:null}),3200);
          });
      },
      gridCols:this.state.narrow?"1fr":"minmax(340px,400px) 1fr",
      demoUsers:((this.state.ROLES)||[]).map(r=>{
        const on=picked===r.id;
        return {
        role:lang==="ar"?r.ar:r.label, name:lang==="ar"?r.demo.ar:r.demo.name, icon:r.icon, on,
        limit:r.limit===null?t("Full"):(r.limit===0?"—":(r.limit/1000)+"k"),
        limitStyle:"flex-shrink:0;font-size:10px;font-weight:700;padding:2px 6px;border-radius:9999px;white-space:nowrap;font-family:var(--font-mono,monospace);"+(r.limit===null?"background:var(--salis-gradient);color:#fff":r.limit===0?"background:var(--surface-inset);color:var(--text-muted)":"background:rgba(10,94,215,.1);color:var(--salis-blue)"),
        cardStyle:"display:flex;align-items:center;gap:9px;width:100%;min-height:52px;padding:9px 11px;border-radius:10px;cursor:pointer;text-align:start;position:relative;border-style:solid;border-width:1px;transition-property:all;transition-duration:.15s;transition-timing-function:ease;background-color:"+(on?(dark?"#10233D":"#EFF4FD"):"var(--surface-card)")+";border-color:"+(on?"var(--salis-blue)":"var(--border-default)")+";box-shadow:"+(on?"0 0 0 3px "+(dark?"#173963":"#D7E5FA"):"none"),
        iconStyle:"flex-shrink:0;width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:"+(on?"var(--salis-gradient)":"rgba(10,94,215,.09)")+";color:"+(on?"#fff":r.color),
        checkStyle:"position:absolute;top:5px;inset-inline-end:5px;width:16px;height:16px;border-radius:50%;background-color:var(--salis-blue);color:#fff;display:flex;align-items:center;justify-content:center",
        fill:()=>{
          clearTimeout(this._tt);
          this.setState({email:r.demo.email,pw:DEMO_PW,picked:r.id,show:false,
            toast:{err:false,title:t("Credentials filled"),desc:r.demo.email+" · "+(lang==="ar"?r.ar:r.label)}});
          this._tt=setTimeout(()=>this.setState({toast:null}),2600);
        }
      };}),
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
      <div dir={V.dir} data-screen-label="Login" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.1),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: "400px", height: "400px", borderRadius: "50%", background: "radial-gradient(circle,rgba(249,115,22,.05),transparent 65%)", filter: "blur(64px)" }} />
        </div>
        <div style={{ position: "absolute", top: "16px", insetInlineEnd: "16px", zIndex: "50", display: "flex", gap: "8px" }}>
          <button onClick={V.toggleLang} aria-label="Toggle language" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "32px", padding: "0 10px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", transition: "all .15s ease" }}>
            <Icon name="Globe" size="14" />
            <span>
              {V.langLabel}
            </span>
          </button>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", color: "var(--text-muted)", transition: "all .15s ease" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ width: "100%", maxWidth: "880px", padding: "16px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease" }}>
          <div style={css(`display:grid;grid-template-columns:${V.gridCols ?? ""};gap:16px;align-items:start`)}>
            <div style={{ background: "color-mix(in srgb,var(--surface-card) 85%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "24px 24px 0", display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "-16px", background: "var(--salis-gradient)", borderRadius: "16px", filter: "blur(24px)", opacity: ".2" }} />
                    <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ position: "relative", width: "176px", height: "auto", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.15))" }} />
                  </div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <h2 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "700", fontSize: "24px", color: "var(--text-heading)" }}>
                    {V.t?.signIn}
                  </h2>
                  <p style={{ margin: "8px 0 0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
                    {V.t?.creds}
                  </p>
                </div>
              </div>
              <form onSubmit={V.submit} style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label htmlFor="email" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                    {V.t?.email}
                  </label>
                  <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <Icon name="Mail" size="20" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                    <input id="email" type="email" placeholder="your@email.com" value={V.email ?? ""} onChange={V.setEmail} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "40px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label htmlFor="pw" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                    {V.t?.password}
                  </label>
                  <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                    <Icon name="Lock" size="20" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                    <input id="pw" type={V.pwType} placeholder="••••••••" value={V.pw ?? ""} onChange={V.setPw} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "48px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "40px", paddingInlineEnd: "44px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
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
                <button type="submit" className={cx(undefined, pseudo("hover", "background:var(--salis-gradient-hover);transform:translateY(-1px);box-shadow:0 8px 20px rgba(10,94,215,.35)"))} style={{ width: "100%", height: "48px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", transition: "all .2s ease" }}>
                  {V.t?.signIn}
                </button>
                <p style={{ margin: "0", textAlign: "center", fontSize: "14px", fontFamily: "var(--font-action)", color: "var(--text-muted)" }}>
                  {V.t?.noAcct}
                  {" "}
                  <a href={"/register"} style={{ fontWeight: "600" }}>
                    {V.t?.register}
                  </a>
                </p>
              </form>
            </div>
            <div style={{ background: "color-mix(in srgb,var(--surface-card) 85%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "12px", boxShadow: "var(--shadow-lg)", padding: "20px", display: "flex", flexDirection: "column", gap: "13px" }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name="Users" size="14" />
                  </span>
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                    {V.t?.demoTitle}
                  </p>
                </div>
                <p style={{ margin: "7px 0 0", fontSize: "12px", lineHeight: "1.55", color: "var(--text-muted)", textWrap: "pretty" }}>
                  {V.t?.demoSub}
                </p>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: "7px", maxHeight: "428px", overflowY: "auto", paddingInlineEnd: "2px" }}>
                {list(V.demoUsers).map((u: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button type="button" onClick={u?.fill} aria-pressed={u?.on} className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.4);box-shadow:var(--shadow-lg);transform:translateY(-1px)"))} style={css(u?.cardStyle)}>
                      {" "}
                      <span style={css(u?.iconStyle)}>
                        <Icon name={u?.icon} size="15" />
                      </span>
                      {" "}
                      <span style={{ minWidth: "0", flex: "1", display: "flex", flexDirection: "column", gap: "2px", textAlign: "start" }}>
                        <span style={{ display: "block", fontSize: "12.5px", fontWeight: "600", lineHeight: "1.25", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {u?.role}
                        </span>
                        <span style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: "0" }}>
                          <span style={{ flex: "1", minWidth: "0", fontSize: "11px", lineHeight: "1.3", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {u?.name}
                          </span>
                          <span style={css(u?.limitStyle)}>
                            {u?.limit}
                          </span>
                        </span>
                      </span>
                      {" "}
                      {u?.on ? (
                        <>
                          <span style={css(u?.checkStyle)}>
                            <Icon name="Check" size="11" strokeWidth={"3"} />
                          </span>
                        </>
                      ) : null}
                      {" "}
                    </button>
                  </React.Fragment>
                ))}
              </div>
              <p style={{ margin: "0", paddingTop: "11px", borderTop: "1px solid var(--border-default)", fontSize: "11.5px", lineHeight: "1.5", color: "var(--text-muted)", display: "flex", gap: "7px" }}>
                <Icon name="Info" size="13" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "1px" }} />
                <span>
                  {V.t?.demoNote}
                </span>
              </p>
            </div>
          </div>
        </div>
        {V.hasToast ? (
          <>
            <div style={{ position: "fixed", bottom: "24px", insetInlineEnd: "24px", zIndex: "100", display: "flex", alignItems: "flex-start", gap: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px 16px", boxShadow: "var(--shadow-lg)", minWidth: "280px", animation: "fadeUp .25s ease" }}>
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

export default withScreenRuntime(Login);
