/**
 * AdvancedSettingsMobile — GENERATED from project/AdvancedSettings.Mobile.dc.html by tools/dc2tsx.mjs.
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

class AdvancedSettingsMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},toggles:{twoFa:true,emailNotif:true,smsAlert:false,autoBackup:true,auditLog:true}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const T=this.state.toggles;
    const tog=(key)=>({hasToggle:true,hasValue:false,hasBadge:false,toggle:()=>this.setState(s=>({toggles:{...s.toggles,[key]:!T[key]}})),
      toggleBg:T[key]?"background:var(--salis-gradient)":"background:var(--border-strong)",togglePos:T[key]?"inset-inline-start:22px":"inset-inline-start:2px"});
    const val=(v)=>({hasToggle:false,hasValue:true,hasBadge:false,value:v});
    const badge=(b,bg,fg)=>({hasToggle:false,hasValue:false,hasBadge:true,badge:b,badgeStyle:"font-size:10px;font-weight:600;padding:3px 8px;border-radius:6px;background:"+bg+";color:"+fg});
    const sections=[
      {icon:"Building2",title:t("Workshop Information"),items:[
        {label:t("Workshop Name"),desc:"Al-Amri Auto Center",...val("Al-Amri")},
        {label:t("VAT Rate"),desc:t("Tax Settings"),...val("15%")},
        {label:t("Business Hours"),desc:rtl?"السبت-الخميس":"Sat–Thu",...val("8–18")}]},
      {icon:"Shield",title:t("Security Settings"),items:[
        {label:t("Two-Factor Authentication"),desc:rtl?"أمان إضافي":"Extra security",...tog("twoFa")},
        {label:t("Session Timeout"),desc:rtl?"انتهاء تلقائي":"Auto-expire",...val("30 min")},
        {label:t("Audit Log"),desc:rtl?"تتبع الإجراءات":"Track actions",...tog("auditLog")}]},
      {icon:"Bell",title:t("Notifications Preferences"),items:[
        {label:t("Email Notifications"),desc:rtl?"إشعارات البريد":"Email alerts",...tog("emailNotif")},
        {label:t("SMS Alerts"),desc:rtl?"رسائل نصية":"SMS alerts",...tog("smsAlert")}]},
      {icon:"Plug",title:t("Integrations"),items:[
        {label:"ZATCA",desc:rtl?"فوترة إلكترونية":"E-invoicing",...badge(t("Connected"),"rgba(10,94,215,.1)","#0A5ED7")},
        {label:"WhatsApp",desc:rtl?"إشعارات":"Notifications",...badge(t("Connected"),"rgba(10,94,215,.1)","#0A5ED7")},
        {label:rtl?"محاسبة":"Accounting",desc:rtl?"تصدير مالي":"Export",...badge(t("Disconnected"),"rgba(249,115,22,.1)","#F97316")}]},
      {icon:"Database",title:t("Data Management"),items:[
        {label:t("Auto Backup"),desc:rtl?"نسخ يومي":"Daily backup",...tog("autoBackup")},
        {label:t("Retention Period"),desc:rtl?"احتفاظ":"Data retention",...val(t("1 year"))}]}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      sections,t:{settings:t("Settings"),saveChanges:t("Save Changes")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Settings-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/settings"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.settings}
            </h1>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          {list(V.sections).map((sec: any, $index: number) => (
            <React.Fragment key={$index}>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name={sec?.icon} size="14" />
                  </span>
                  <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {sec?.title}
                  </h3>
                </div>
                {list(sec?.items).map((si: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 0", borderBottom: "1px solid var(--border-default)" }}>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                          {si?.label}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {si?.desc}
                        </p>
                      </div>
                      {si?.hasToggle ? (
                        <>
                          <button onClick={si?.toggle} style={css(`width:44px;height:24px;border-radius:12px;border:none;cursor:pointer;position:relative;transition:background .2s ease;flex-shrink:0;${si?.toggleBg ?? ""}`)}>
                            <span style={css(`position:absolute;top:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:inset-inline-start .2s ease;${si?.togglePos ?? ""}`)} />
                          </button>
                        </>
                      ) : null}
                      {si?.hasValue ? (
                        <>
                          <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-heading)", padding: "4px 10px", borderRadius: "6px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", flexShrink: "0" }}>
                            {si?.value}
                          </span>
                        </>
                      ) : null}
                      {si?.hasBadge ? (
                        <>
                          <span style={css(`${si?.badgeStyle ?? ""};flex-shrink:0`)}>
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
          <button style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="Save" size="16" />
            {V.t?.saveChanges}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(AdvancedSettingsMobile);
