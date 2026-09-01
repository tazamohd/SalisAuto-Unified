/**
 * WhatsAppCampaigns — GENERATED from project/WhatsAppCampaigns.dc.html by tools/dc2tsx.mjs.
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

class WhatsAppCampaigns extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="whatsapp-campaigns";return{label:t(it.l),icon:g.icon,href:it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
const stMap={running:pill("rgba(10,94,215,.1)","#0A5ED7"),completed:pill("rgba(11,31,59,.1)","#0B1F3B"),scheduled:pill("rgba(249,115,22,.1)","#F97316")};
const raw=[["New Customer Welcome","Ongoing","890","91%","running"],["Service Status Updates","Ongoing","2,240","96%","running"],["Estimate Approvals","Ongoing","640","84%","running"],["Fleet Monthly Digest","Aug 1, 2026","0","—","scheduled"],["Eid Greetings","Apr 2, 2026","4,100","93%","completed"]];
const rows=raw.map(r=>({name:t(r[0]),date:r[1],sent:r[2],rate:r[3],status:t(r[4].charAt(0).toUpperCase()+r[4].slice(1)),stStyle:stMap[r[4]]}));
const kpiRaw=[["MessageCircle","Messages Sent","7,870"],["CheckCheck","Read Rate","93.8%"],["Reply","Reply Rate","41.2%"],["ShieldCheck","Template Status","Approved"]];
const tint=[["rgba(10,94,215,.1)","#0A5ED7"],["rgba(11,179,255,.1)","#0BB3FF"],["rgba(249,115,22,.1)","#F97316"],["rgba(11,31,59,.1)","#0B1F3B"]];
const kpis=kpiRaw.map((k,i)=>({icon:k[0],label:t(k[1]),value:k[2],iconStyle:ic(tint[i][0],tint[i][1])}));
const extra={rows,kpis,subjectVal:"Template: service_status_update",messageVal:"مرحباً {{customer_name}} 👋 سيارتك {{vehicle}} الآن في مرحلة فحص الجودة. الموعد المتوقع للتسليم: {{eta}}. شكراً لاختيارك سالِس أوتو.",templates:["Service Status Update","Estimate Approval","Delivery Confirmation"].map(x=>t(x)),
 t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("WhatsApp Campaigns"),subtitle:t("CRM & Marketing"),newBtn:t("Create Campaign"),campaignsList:t("Campaigns"),name:t("Campaign Name"),sent:t("Recipients"),rate:t("Open Rate"),status:t("Status"),composer:t("Create Campaign"),audience:t("Recipients"),audienceVal:t("Opted-in Customers · 890"),subjectLabel:t("Subject Line"),message:t("Message"),scheduleBtn:t("Schedule"),sendNow:t("Send Now"),templates:t("Templates")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="WhatsApp Campaigns" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.userName}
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
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="MessageCircle" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
                <button className={cx(undefined, pseudo("hover", "transform:translateY(-1px)"))} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                  <Icon name="Plus" size="16" />
                  {V.t?.newBtn}
                </button>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.kpis).map((k: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={css(k?.iconStyle)}>
                          <Icon name={k?.icon} size="16" />
                        </span>
                        <span style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                          {k?.label}
                        </span>
                      </div>
                      <h4 style={{ margin: "8px 0 0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                        {k?.value}
                      </h4>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "24px", alignItems: "start" }}>
                <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                  <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border-default)" }}>
                    <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.campaignsList}
                    </h3>
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
                    <thead>
                      <tr>
                        <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                          {V.t?.name}
                        </th>
                        <th style={{ height: "40px", padding: "0 16px", textAlign: "end", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                          {V.t?.sent}
                        </th>
                        <th style={{ height: "40px", padding: "0 16px", textAlign: "end", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                          {V.t?.rate}
                        </th>
                        <th style={{ height: "40px", padding: "0 24px", textAlign: "start", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                          {V.t?.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {list(V.rows).map((r: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ cursor: "pointer", transition: "background .15s" }}>
                            <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)" }}>
                              <p style={{ margin: "0", fontWeight: "500" }}>
                                {r?.name}
                              </p>
                              <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                                {r?.date}
                              </p>
                            </td>
                            <td style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
                              {r?.sent}
                            </td>
                            <td style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-default)", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--salis-blue)", fontWeight: "600" }}>
                              {r?.rate}
                            </td>
                            <td style={{ padding: "12px 24px", borderBottom: "1px solid var(--border-default)" }}>
                              <span style={css(r?.stStyle)}>
                                {r?.status}
                              </span>
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.composer}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.audience}
                        </label>
                        <div style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "6px" }}>
                          <Icon name="Users" size="14" style={{ color: "var(--text-muted)" }} />
                          {V.t?.audienceVal}
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.subjectLabel}
                        </label>
                        <input value={V.subjectVal ?? ""} readOnly style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.message}
                        </label>
                        <textarea rows="5" style={{ borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "vertical", fontFamily: "var(--font-ui)" }}>
                          {V.messageVal}
                        </textarea>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button style={{ flex: "1", height: "38px", borderRadius: "8px", border: "1.5px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
                          {V.t?.scheduleBtn}
                        </button>
                        <button style={{ flex: "1", height: "38px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600" }}>
                          {V.t?.sendNow}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.templates}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {list(V.templates).map((tp: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <button className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3)"))} style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", cursor: "pointer", textAlign: "start", transition: "all .15s" }}>
                            <Icon name="FileText" size="14" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                            <span style={{ flex: "1", fontSize: "12px", color: "var(--text-body)" }}>
                              {tp}
                            </span>
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(WhatsAppCampaigns);
