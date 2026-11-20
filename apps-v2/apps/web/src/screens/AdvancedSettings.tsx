/**
 * AdvancedSettings — GENERATED from project/AdvancedSettings.dc.html by tools/dc2tsx.mjs.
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

class AdvancedSettings extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{},toggles:{twoFa:true,emailNotif:true,smsAlert:false,autoBackup:true,auditLog:true}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Settings"))};});
    const T=this.state.toggles;
    const tog=(key)=>({hasToggle:true,hasValue:false,hasBadge:false,toggle:()=>this.setState(s=>({toggles:{...s.toggles,[key]:!T[key]}})),
      toggleBg:T[key]?"background:var(--salis-gradient)":"background:var(--border-strong)",togglePos:T[key]?"inset-inline-start:22px":"inset-inline-start:2px"});
    const val=(v)=>({hasToggle:false,hasValue:true,hasBadge:false,value:v});
    const badge=(b,bg,fg)=>({hasToggle:false,hasValue:false,hasBadge:true,badge:b,badgeStyle:"font-size:11px;font-weight:600;padding:4px 10px;border-radius:6px;background:"+bg+";color:"+fg});
    const sections=[
      {icon:"Building2",title:t("Workshop Information"),items:[
        {label:t("Workshop Name"),desc:"Al-Amri Auto Center",...val("Al-Amri Auto Center")},
        {label:t("VAT Rate"),desc:t("Tax Settings"),...val("15%")},
        {label:t("Business Hours"),desc:rtl?"السبت-الخميس":"Sat–Thu, 8 AM – 6 PM",...val("8–18")}]},
      {icon:"Shield",title:t("Security Settings"),items:[
        {label:t("Two-Factor Authentication"),desc:rtl?"طبقة أمان إضافية":"Extra layer of security",...tog("twoFa")},
        {label:t("Session Timeout"),desc:rtl?"انتهاء تلقائي بعد":"Auto-expire after inactivity",...val("30 min")},
        {label:t("Audit Log"),desc:rtl?"تتبع جميع الإجراءات":"Track all system actions",...tog("auditLog")}]},
      {icon:"Bell",title:t("Notifications Preferences"),items:[
        {label:t("Email Notifications"),desc:rtl?"إشعارات البريد الإلكتروني":"Receive email alerts",...tog("emailNotif")},
        {label:t("SMS Alerts"),desc:rtl?"تنبيهات الرسائل النصية":"SMS for critical alerts",...tog("smsAlert")}]},
      {icon:"Plug",title:t("Integrations"),items:[
        {label:"ZATCA E-Invoice",desc:rtl?"ربط الفوترة الإلكترونية":"Saudi e-invoicing integration",...badge(t("Connected"),"rgba(10,94,215,.1)","#0A5ED7")},
        {label:"WhatsApp Business",desc:rtl?"إشعارات العملاء":"Customer notifications",...badge(t("Connected"),"rgba(10,94,215,.1)","#0A5ED7")},
        {label:"Accounting Software",desc:rtl?"تصدير البيانات المالية":"Financial data export",...badge(t("Disconnected"),"rgba(249,115,22,.1)","#F97316")}]},
      {icon:"Database",title:t("Data Management"),items:[
        {label:t("Auto Backup"),desc:rtl?"نسخ احتياطي يومي":"Daily automatic backup",...tog("autoBackup")},
        {label:t("Retention Period"),desc:rtl?"مدة الاحتفاظ بالبيانات":"How long to keep data",...val(t("1 year"))}]}
    ];
    return {rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,sections,
      t:{admin:t("ADMIN"),logout:t("Logout"),advSettings:t("Settings"),configureSystem:rtl?"تكوين النظام":"Configure your system",saveChanges:t("Save Changes")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Advanced-Settings" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                  Khalid Al-Amri
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              {list(V.navGroups).map((g: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div>
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                      <span>
                        {g?.label}
                      </span>
                      <span style={{ flex: "1" }} />
                      <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                    </button>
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
                  </div>
                </React.Fragment>
              ))}
            </div>
          </nav>
          <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "900px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div style={{ position: "relative" }}>
                  <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                  <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                    <Icon name="Settings" size="28" />
                  </div>
                </div>
                <div>
                  <h1 style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {V.t?.advSettings}
                  </h1>
                  <p style={{ margin: "2px 0 0", fontSize: "14px", color: "var(--text-muted)" }}>
                    {V.t?.configureSystem}
                  </p>
                </div>
              </div>
              {list(V.sections).map((sec: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                        <Icon name={sec?.icon} size="18" />
                      </span>
                      <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                        {sec?.title}
                      </h3>
                    </div>
                    {list(sec?.items).map((si: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 0", borderBottom: "1px solid var(--border-default)" }}>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "14px", fontWeight: "500", color: "var(--text-body)" }}>
                              {si?.label}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                              {si?.desc}
                            </p>
                          </div>
                          {si?.hasToggle ? (
                            <>
                              <button onClick={si?.toggle} style={css(`width:44px;height:24px;border-radius:12px;border:none;cursor:pointer;position:relative;transition:background .2s ease;${si?.toggleBg ?? ""}`)}>
                                <span style={css(`position:absolute;top:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:inset-inline-start .2s ease;${si?.togglePos ?? ""}`)} />
                              </button>
                            </>
                          ) : null}
                          {si?.hasValue ? (
                            <>
                              <span style={{ fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", padding: "6px 12px", borderRadius: "6px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                                {si?.value}
                              </span>
                            </>
                          ) : null}
                          {si?.hasBadge ? (
                            <>
                              <span style={css(si?.badgeStyle)}>
                                {si?.badge}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </React.Fragment>
              ))}
              <button style={{ width: "100%", maxWidth: "280px", height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", alignSelf: "flex-end" }}>
                <Icon name="Save" size="16" />
                {V.t?.saveChanges}
              </button>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AdvancedSettings);
