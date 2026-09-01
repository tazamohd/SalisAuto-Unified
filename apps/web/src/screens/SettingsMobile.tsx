/**
 * SettingsMobile — GENERATED from project/Settings.Mobile.dc.html by tools/dc2tsx.mjs.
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


type Props = { theme?: any; lang?: any; userName?: any; [key: string]: any } & ScreenRuntime;

class SettingsMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={dark:null,lang:null,open:null,data:null,drawerOpen:false,wsName:"Al-Amri Auto Center",email:true,sms:false,tfa:true};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];
    const open=this.state.open??NAV.map(g=>g.label);
    const navGroups=NAV.map(g=>{
      const isOpen=open.includes(g.label);
      return {label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),
        toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),
        items:g.items.map(it=>{
          const on=it.r==="settings";
          return {label:t(it.l),icon:g.icon,href:(D&&D.MOBILE_HREF&&D.MOBILE_HREF[it.r])||it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const sw=on=>"width:42px;height:24px;border-radius:9999px;border:none;cursor:pointer;position:relative;padding:2px;transition:background .2s ease;"+(on?"background:var(--salis-gradient)":"background:var(--border-strong)");
    const knob=on=>"display:block;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .2s ease;transform:translateX("+(on?(rtl?"-18px":"18px"):"0")+")";
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",
      drawerOpen:this.state.drawerOpen,openDrawer:()=>this.setState({drawerOpen:true}),closeDrawer:()=>this.setState({drawerOpen:false}),
      navGroups,
      wsName:this.state.wsName,setWsName:e=>this.setState({wsName:e.target.value}),
      swEmailStyle:sw(this.state.email),swEmailKnob:knob(this.state.email),toggleEmailNotif:()=>this.setState(s=>({email:!s.email})),
      swSmsStyle:sw(this.state.sms),swSmsKnob:knob(this.state.sms),toggleSms:()=>this.setState(s=>({sms:!s.sms})),
      sw2faStyle:sw(this.state.tfa),sw2faKnob:knob(this.state.tfa),toggle2fa:()=>this.setState(s=>({tfa:!s.tfa})),
      save:()=>{},
      t:{logout:t("Logout"),title:t("Settings"),title2:t("Billing & Subscription"),wsProfile:t("Workshop Profile"),wsName:t("Workshop Name"),phone:t("Phone"),notifPrefs:t("Notifications Preferences"),emailNotif:t("Email Notifications"),smsAlerts:t("SMS Alerts"),twoFactor:t("Two-Factor Authentication"),billing:t("Billing & Subscription"),currentPlan:t("Current Plan"),save:t("Save Changes")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Settings-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} aria-label="Open menu" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "14px" }}>
              <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.wsProfile}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.wsName}
                </label>
                <input value={V.wsName ?? ""} onChange={V.setWsName} style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "14px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                  {V.t?.phone}
                </label>
                <input dir="ltr" value="+966 55 123 4567" readOnly style={{ height: "44px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "14px" }}>
              <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.notifPrefs}
              </h3>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                  {V.t?.emailNotif}
                </span>
                <button onClick={V.toggleEmailNotif} style={css(V.swEmailStyle)}>
                  <span style={css(V.swEmailKnob)} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                  {V.t?.smsAlerts}
                </span>
                <button onClick={V.toggleSms} style={css(V.swSmsStyle)}>
                  <span style={css(V.swSmsKnob)} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                  {V.t?.twoFactor}
                </span>
                <button onClick={V.toggle2fa} style={css(V.sw2faStyle)}>
                  <span style={css(V.sw2faKnob)} />
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "10px" }}>
              <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.billing}
              </h3>
              <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)" }}>
                {V.t?.currentPlan}
                {": "}
                <span style={{ fontWeight: "600", color: "var(--salis-blue)" }}>
                  PRO
                </span>
              </p>
              <button style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "1.5px solid var(--salis-blue)", borderRadius: "8px", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "13px", color: "var(--salis-blue)" }}>
                {V.t?.title2}
              </button>
            </div>
            <button onClick={V.save} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "46px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Check" size="16" />
              {V.t?.save}
            </button>
          </div>
        </main>
        {V.drawerOpen ? (
          <>
            <div onClick={V.closeDrawer} style={{ position: "fixed", inset: "0", background: "rgba(0,0,0,.45)", zIndex: "20" }} />
            <aside style={{ position: "fixed", top: "0", bottom: "0", insetInlineStart: "0", width: "78%", maxWidth: "300px", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", zIndex: "21", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "14px 12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {V.userInitial}
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} aria-label="Close menu" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {list(V.navGroups).map((g: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div>
                        {" "}
                        <button onClick={g?.toggle} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                          <span>
                            {g?.label}
                          </span>
                          <span style={{ flex: "1" }} />
                          <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                        </button>
                        {" "}
                        {g?.open ? (
                          <>
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                              {list(g?.items).map((it: any, $index: number) => (
                                <React.Fragment key={$index}>
                                  <a href={it?.href} style={css(it?.style)}>
                                    <Icon name={it?.icon} size="14" />
                                    <span>
                                      {it?.label}
                                    </span>
                                  </a>
                                </React.Fragment>
                              ))}
                            </div>
                          </>
                        ) : null}
                        {" "}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </nav>
              <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                  <Icon name="Globe" size="14" />
                  <span>
                    {V.langLabel}
                  </span>
                </button>
                <a href={"/login"} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)" }}>
                  <Icon name="LogOut" size="16" />
                  <span>
                    {V.t?.logout}
                  </span>
                </a>
              </div>
            </aside>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(SettingsMobile);
