/**
 * CRMCalendarMobile — GENERATED from project/CRMCalendar.Mobile.dc.html by tools/dc2tsx.mjs.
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


type Props = { [key: string]: any } & ScreenRuntime;

class CRMCalendarMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,drawer:false};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="crm-calendar";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
const dayHeaders=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(x=>t(x));
const evs={22:["Call: Tariq Al-Dosari","rgba(10,94,215,.12)","#0A5ED7"],23:["Demo: Al-Mamlaka","rgba(11,179,255,.12)","#0BB3FF"],25:["Proposal due: Gulf","rgba(249,115,22,.12)","#F97316"],28:["QBR: Riyadh Motors","rgba(11,31,59,.12)","#0B1F3B"],30:["Contract signing","rgba(10,94,215,.12)","#0A5ED7"]};
const calDays=[];for(let i=0;i<35;i++){const dnum=i-2;const num=dnum>=1&&dnum<=31?String(dnum):"";const today=dnum===24;const e=evs[dnum];calDays.push({num,bg:today?"rgba(10,94,215,.04)":"transparent",weight:today?"700":"400",color:num?(today?"var(--salis-blue)":"var(--text-body)"):"transparent",hasEvent:!!e,event:e?t(e[0]):"",evBg:e?e[1]:"",evFg:e?e[2]:""});}
const agenda=[{title:t("Call: Tariq Al-Dosari"),time:"09:30",who:"Khalid Al-Amri",color:"#0A5ED7"},{title:t("Demo: Al-Mamlaka Logistics"),time:"11:00",who:"Fatima Al-Zahrani",color:"#0BB3FF"},{title:t("Proposal review"),time:"14:00",who:"Ahmed Al-Rashid",color:"#F97316"},{title:t("Pipeline sync"),time:"16:30",who:"Sales Team",color:"#0B1F3B"}];
const legend=[{label:t("Calls"),color:"#0A5ED7"},{label:t("Meetings"),color:"#0BB3FF"},{label:t("Deadlines"),color:"#F97316"},{label:t("Reviews"),color:"#0B1F3B"}];
const extra={dayHeaders,calDays,agenda,legend,t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("CRM Calendar"),subtitle:t("CRM & Marketing"),newBtn:t("New Task"),today:t("Today's Tasks"),legend:t("Legend")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CRMCalendar-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {list(V.agenda).map((a: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ display: "flex", gap: "10px", padding: "12px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <span style={css(`width:3px;border-radius:9999px;background:${a?.color ?? ""};flex-shrink:0`)} />
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {a?.title}
                      </p>
                      <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {a?.time}
                        {" · "}
                        {a?.who}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)" }}>
              <h3 style={{ margin: "0 0 10px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.legend}
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {list(V.legend).map((lg: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={css(`width:10px;height:10px;border-radius:3px;background:${lg?.color ?? ""}`)} />
                      <span style={{ fontSize: "12px", color: "var(--text-body)" }}>
                        {lg?.label}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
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
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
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

export default withScreenRuntime(CRMCalendarMobile);
