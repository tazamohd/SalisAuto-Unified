/**
 * ReceiptsMobile — GENERATED from project/Receipts.Mobile.dc.html by tools/dc2tsx.mjs.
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

class ReceiptsMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,drawer:false};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const navGroups=NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="receipts";return{label:t(it.l),icon:g.icon,href:MH[it.r]||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:500;background:"+bg+";color:"+fg;
const stMap={cleared:pill("rgba(10,94,215,.1)","#0A5ED7"),pending:pill("rgba(249,115,22,.1)","#F97316")};
const mIcons={"Mada":"CreditCard","Cash":"Banknote","Bank Transfer":"Building","Visa":"CreditCard"};
const raw=D?D.RECEIPTS:[];
const receipts=raw.map(r=>({id:r.id,date:r.date,customer:r.customer,invoice:r.invoice,method:t(r.method),mIcon:mIcons[r.method]||"CreditCard",amount:r.amount,status:t(r.status.charAt(0).toUpperCase()+r.status.slice(1)),stStyle:stMap[r.status]||stMap.pending}));
const total=raw.reduce((s,r)=>s+parseInt(r.amount.replace(/[^0-9]/g,"")),0);
const pend=raw.filter(r=>r.status==="pending").reduce((s,r)=>s+parseInt(r.amount.replace(/[^0-9]/g,"")),0);
const kpis=[{icon:"Receipt",label:t("Receipts"),value:String(raw.length),iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},{icon:"Banknote",label:t("Total Collected"),value:"SAR "+total.toLocaleString(),iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},{icon:"Clock",label:t("Pending Clearance"),value:"SAR "+pend.toLocaleString(),iconStyle:ic("rgba(249,115,22,.1)","#F97316")},{icon:"CalendarCheck",label:t("This Month"),value:String(raw.length),iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")}];
const extra={receipts,kpis,t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Receipts"),subtitle:t("Accounting"),newBtn:t("New Receipt"),rcpId:t("Receipt #"),date:t("Date"),customer:t("Customer"),invoice:t("Invoice"),method:t("Payment Method"),amount:t("Amount"),status:t("Status")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Receipts-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
            <div className={"hscroll"} style={{ display: "flex", gap: "10px", overflowX: "auto", margin: "0 -16px", padding: "0 16px 4px" }}>
              {list(V.kpis).map((k: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ flex: "0 0 140px", background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                      {k?.label}
                    </span>
                    <h4 style={{ margin: "4px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {k?.value}
                    </h4>
                  </div>
                </React.Fragment>
              ))}
            </div>
            {list(V.receipts).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "14px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "6px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                      {r?.id}
                    </span>
                    <span style={css(r?.stStyle)}>
                      {r?.status}
                    </span>
                  </div>
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    {r?.customer}
                  </p>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "12px", color: "var(--text-muted)" }}>
                      <Icon name={r?.mIcon} size="12" />
                      {r?.method}
                      {" · "}
                      {r?.date}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {r?.amount}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))}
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

export default withScreenRuntime(ReceiptsMobile);
