/**
 * Onboarding — GENERATED from project/Onboarding.dc.html by tools/dc2tsx.mjs.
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

class Onboarding extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,step:0,wsName:"",city:"Riyadh",phone:"",vat:"",sel:["Maintenance","Repair"],invEmail:"",invRole:"Technician",invites:[],AR:{},SERVICES:[]};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,SERVICES:m.SERVICES}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const AR=this.state.AR,t=s=>lang==="ar"?(AR[s]||s):s;
    const step=this.state.step,rtl=lang==="ar";
    const stepLabels=["Workshop Details","Services","Invite Team"];
    const steps=stepLabels.map((l,i)=>{
      const done=i<step,active=i===step;
      return {n:String(i+1),label:t(l),done,notDone:!done,hasLine:i<2,flex:i<2?"1":"0",
        circleStyle:"width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--font-action);font-size:14px;font-weight:600;flex-shrink:0;transition:all .2s ease;"+(done||active?"background:var(--salis-gradient);color:#fff;box-shadow:0 4px 12px rgba(10,94,215,.3)":"background:var(--surface-inset);border:1.5px solid var(--border-strong);color:var(--text-muted)"),
        labelStyle:"font-family:var(--font-action);font-size:11px;font-weight:500;letter-spacing:.02em;white-space:nowrap;"+(active?"color:var(--salis-blue)":"color:var(--text-muted)"),
        lineStyle:"flex:1;height:2px;margin:0 12px;margin-bottom:20px;border-radius:9999px;"+(done?"background:var(--salis-gradient-r)":"background:var(--border-default)")};
    });
    const services=(this.state.SERVICES||[]).map(([icon,label])=>{
      const on=this.state.sel.includes(label);
      return {icon,label:t(label),
        style:"display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 8px;border-radius:12px;cursor:pointer;transition:all .2s ease;font-family:var(--font-action);"+(on?"border:1.5px solid var(--salis-blue);background:rgba(10,94,215,.06);color:var(--salis-blue);box-shadow:0 0 0 1px rgba(10,94,215,.15)":"border:1px solid var(--border-default);background:var(--surface-card);color:var(--text-body)"),
        capStyle:"padding:10px;border-radius:12px;display:flex;"+(on?"background:var(--salis-gradient);color:#fff":"background:rgba(10,94,215,.08);color:var(--salis-blue)"),
        toggle:()=>this.setState(s=>({sel:s.sel.includes(label)?s.sel.filter(x=>x!==label):[...s.sel,label]}))};
    });
    const invites=this.state.invites.map((iv,idx)=>({email:iv.email,role:t(iv.role),initial:iv.email[0].toUpperCase(),remove:()=>this.setState(s=>({invites:s.invites.filter((_,j)=>j!==idx)}))}));
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      t:{title:t("Workshop Setup"),subtitle:t("Set up your workshop in a few steps"),wsName:t("Workshop Name"),wsNamePh:t("Al-Amri Auto Center"),city:t("City"),phone:t("Phone"),vat:t("VAT Number"),svcHint:t("Select the services you offer"),inviteTitle:t("Invite your team"),inviteHint:t("You can also do this later from Settings"),emailPh:t("Email address"),add:t("Add"),back:t("Back"),skip:t("Skip for now")},
      progStyle:"height:100%;width:"+((step+1)/3*100)+"%;background:var(--salis-gradient-r);border-radius:9999px;transition:width .3s ease",
      steps,services,invites,
      cities:["Riyadh","Jeddah","Dammam","Makkah","Madinah"].map(c=>({v:c,l:t(c)})),
      roles:["Technician","Service Advisor","Manager"].map(r=>({v:r,l:t(r)})),
      isStep0:step===0,isStep1:step===1,isStep2:step===2,
      wsName:this.state.wsName,city:this.state.city,phone:this.state.phone,vat:this.state.vat,
      setWsName:e=>this.setState({wsName:e.target.value}),setCity:e=>this.setState({city:e.target.value}),
      setPhone:e=>this.setState({phone:e.target.value}),setVat:e=>this.setState({vat:e.target.value}),
      invEmail:this.state.invEmail,invRole:this.state.invRole,
      setInvEmail:e=>this.setState({invEmail:e.target.value}),setInvRole:e=>this.setState({invRole:e.target.value}),
      addInvite:()=>{const em=this.state.invEmail.trim();if(!em)return;this.setState(s=>({invites:[...s.invites,{email:em,role:s.invRole}],invEmail:""}));},
      canBack:step>0,goBack:()=>this.setState({step:Math.max(0,step-1)}),
      goNext:()=>{if(step<2)this.setState({step:step+1});else this.navigate("/dashboard");},
      nextLabel:step<2?t("Continue"):t("Finish Setup"),
      backChev:rtl?"ChevronRight":"ChevronLeft",nextChev:step<2?(rtl?"ChevronLeft":"ChevronRight"):"Check",
      stepCounter:t("Step")+" "+(step+1)+" "+t("of")+" 3"
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Onboarding" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", padding: "32px 16px" }}>
        <div style={{ position: "absolute", inset: "0", zIndex: "0", pointerEvents: "none" }}>
          <div style={{ position: "absolute", top: "0", right: "0", width: "800px", height: "800px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.1),transparent 65%)", filter: "blur(64px)" }} />
          <div style={{ position: "absolute", bottom: "0", left: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(11,179,255,.1),transparent 65%)", filter: "blur(64px)" }} />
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
        <div style={{ width: "100%", maxWidth: "720px", position: "relative", zIndex: "1", animation: "fadeUp .3s ease", display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", textAlign: "center" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "120px", height: "auto", filter: "drop-shadow(0 4px 8px rgba(0,0,0,.15))" }} />
            <div>
              <h1 style={{ margin: "0", fontFamily: "var(--font-display)", fontWeight: "900", fontSize: "30px", letterSpacing: "-.03em", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                {V.t?.title}
              </h1>
              <p style={{ margin: "6px 0 0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
                {V.t?.subtitle}
              </p>
            </div>
          </div>
          <div style={{ background: "color-mix(in srgb,var(--surface-card) 85%,transparent)", backdropFilter: "blur(24px)", border: "1px solid var(--border-default)", borderRadius: "16px", boxShadow: "var(--shadow-lg)", overflow: "hidden" }}>
            <div style={{ height: "4px", background: "rgba(10,94,215,.1)" }}>
              <div style={css(V.progStyle)} />
            </div>
            <div style={{ padding: "24px 32px 0", display: "flex", alignItems: "center", gap: "0" }}>
              {list(V.steps).map((s: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={css(`display:flex;align-items:center;flex:${s?.flex ?? ""};min-width:0`)}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
                      <span style={css(s?.circleStyle)}>
                        {s?.done ? (
                          <>
                            <Icon name="Check" size="16" strokeWidth={"3"} />
                          </>
                        ) : null}
                        {s?.notDone ? (
                          <>
                            <span>
                              {s?.n}
                            </span>
                          </>
                        ) : null}
                      </span>
                      <span style={css(s?.labelStyle)}>
                        {s?.label}
                      </span>
                    </div>
                    {s?.hasLine ? (
                      <>
                        <div style={css(s?.lineStyle)} />
                      </>
                    ) : null}
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ padding: "28px 32px 32px", display: "flex", flexDirection: "column", gap: "24px", minHeight: "320px" }}>
              {V.isStep0 ? (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", gridColumn: "1/-1" }}>
                      <label htmlFor="wname" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                        {V.t?.wsName}
                      </label>
                      <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <Icon name="Warehouse" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                        <input id="wname" placeholder={V.t?.wsNamePh} value={V.wsName ?? ""} onChange={V.setWsName} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <label htmlFor="wcity" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                        {V.t?.city}
                      </label>
                      <select id="wcity" value={V.city ?? ""} onChange={V.setCity} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-primary)", outline: "none", cursor: "pointer" }}>
                        {list(V.cities).map((c: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <option value={c?.v ?? ""}>
                              {c?.l}
                            </option>
                          </React.Fragment>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <label htmlFor="wphone" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                        {V.t?.phone}
                      </label>
                      <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <Icon name="Phone" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                        <input id="wphone" dir="ltr" placeholder="+966 5X XXX XXXX" value={V.phone ?? ""} onChange={V.setPhone} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
                      </span>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px", gridColumn: "1/-1" }}>
                      <label htmlFor="wvat" style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", letterSpacing: ".025em", color: "var(--text-primary)" }}>
                        {V.t?.vat}
                      </label>
                      <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <Icon name="Receipt" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                        <input id="wvat" dir="ltr" placeholder="3XXXXXXXXXXXXX3" value={V.vat ?? ""} onChange={V.setVat} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
                      </span>
                    </div>
                  </div>
                </>
              ) : null}
              {V.isStep1 ? (
                <>
                  <p style={{ margin: "0", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-muted)" }}>
                    {V.t?.svcHint}
                  </p>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "12px" }}>
                    {list(V.services).map((s: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={s?.toggle} style={css(s?.style)}>
                          {" "}
                          <span style={css(s?.capStyle)}>
                            <Icon name={s?.icon} size="20" />
                          </span>
                          {" "}
                          <span style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", textAlign: "center" }}>
                            {s?.label}
                          </span>
                          {" "}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </>
              ) : null}
              {V.isStep2 ? (
                <>
                  <div>
                    <h3 style={{ margin: "0", fontSize: "17px", fontWeight: "500", color: "var(--text-heading)" }}>
                      {V.t?.inviteTitle}
                    </h3>
                    <p style={{ margin: "4px 0 0", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.inviteHint}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: "12px" }}>
                    <span style={{ position: "relative", display: "flex", alignItems: "center", flex: "1" }}>
                      <Icon name="Mail" size="18" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)", pointerEvents: "none", zIndex: "1" }} />
                      <input placeholder={V.t?.emailPh} value={V.invEmail ?? ""} onChange={V.setInvEmail} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15);background:var(--surface-card)"))} style={{ width: "100%", height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 14px", paddingInlineStart: "38px", fontFamily: "var(--font-action)", fontSize: "14px", color: "var(--text-primary)", outline: "none", transition: "all .2s ease" }} />
                    </span>
                    <select value={V.invRole ?? ""} onChange={V.setInvRole} style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-primary)", outline: "none", cursor: "pointer" }}>
                      {list(V.roles).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <option value={r?.v ?? ""}>
                            {r?.l}
                          </option>
                        </React.Fragment>
                      ))}
                    </select>
                    <button onClick={V.addInvite} className={cx(undefined, pseudo("hover", "background:var(--salis-gradient-hover)"))} style={{ display: "inline-flex", alignItems: "center", gap: "6px", height: "44px", padding: "0 18px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", cursor: "pointer", transition: "all .2s ease" }}>
                      <Icon name="Plus" size="14" />
                      {V.t?.add}
                    </button>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {list(V.invites).map((i: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)" }}>
                          <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                            {i?.initial}
                          </span>
                          <span dir="ltr" style={{ flex: "1", fontSize: "13px", color: "var(--text-body)", fontFamily: "var(--font-ui)" }}>
                            {i?.email}
                          </span>
                          <span style={{ borderRadius: "9999px", padding: "2px 10px", fontSize: "12px", fontWeight: "500", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)" }}>
                            {i?.role}
                          </span>
                          <button onClick={i?.remove} aria-label="Remove" className={cx(undefined, pseudo("hover", "color:var(--salis-orange)"))} style={{ border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", padding: "4px" }}>
                            <Icon name="X" size="14" />
                          </button>
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
            <div style={{ padding: "20px 32px", borderTop: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "12px" }}>
              {V.canBack ? (
                <>
                  <button onClick={V.goBack} className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "44px", padding: "0 20px", borderRadius: "8px", border: "1.5px solid var(--border-strong)", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", color: "var(--text-body)", transition: "all .2s ease" }}>
                    <Icon name={V.backChev} size="16" />
                    {V.t?.back}
                  </button>
                </>
              ) : null}
              <span style={{ flex: "1" }} />
              <a href={"/dashboard"} style={{ fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                {V.t?.skip}
              </a>
              <button onClick={V.goNext} className={cx(undefined, pseudo("hover", "background:var(--salis-gradient-hover);transform:translateY(-1px);box-shadow:0 8px 20px rgba(10,94,215,.35)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "44px", padding: "0 24px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", transition: "all .2s ease" }}>
                {V.nextLabel}
                <Icon name={V.nextChev} size="16" />
              </button>
            </div>
          </div>
          <p style={{ margin: "0", textAlign: "center", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-faint)" }}>
            {V.stepCounter}
          </p>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Onboarding);
