/**
 * CustomerDetail — GENERATED from project/CustomerDetail.dc.html by tools/dc2tsx.mjs.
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

class CustomerDetail extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},NAV:[],collapsed:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR,NAV:(m.navFor?m.navFor(m.NAV):m.NAV)}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const navItem=(icon,label,href,active)=>({icon,label:t(label),href,style:"display:flex;align-items:center;gap:8px;padding:8px 8px 8px 28px;border-radius:6px;font-family:var(--font-action);font-size:13px;font-weight:500;text-decoration:none;"+(active?"background:var(--salis-gradient);color:#fff":"color:var(--text-body)")});
    const navGroups=this.state.NAV.map(g=>{const o=!this.state.collapsed[g.label];return{label:t(g.label),chev:o?"ChevronDown":"ChevronRight",open:o,toggle:()=>this.setState(s=>({collapsed:{...s.collapsed,[g.label]:o}})),items:g.items.map(i=>navItem(g.icon,i.l,i.href,i.l==="Customers"))};});
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const custStats=[
      {icon:"Wrench",label:t("Total Jobs"),value:"12",iconStyle:"padding:10px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"DollarSign",label:t("Total Spent"),value:"SAR 14.2K",iconStyle:"padding:10px;border-radius:10px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"},
      {icon:"Car",label:t("Vehicles"),value:"2",iconStyle:"padding:10px;border-radius:10px;background:rgba(10,94,215,.1);color:var(--salis-blue);display:flex"},
      {icon:"Calendar",label:t("Member Since"),value:"2024",iconStyle:"padding:10px;border-radius:10px;background:rgba(11,179,255,.1);color:#0BB3FF;display:flex"}
    ];
    const custVehicles=[
      {make:"Toyota Camry 2022",plate:"RUH 4821",odo:"42,195 km",status:t("In Service"),statusStyle:pill("rgba(11,179,255,.1)","#0BB3FF")},
      {make:"Lexus ES 350 2020",plate:"RUH 7743",odo:"68,430 km",status:t("Active"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")}
    ];
    const custInvoices=[
      {id:"INV-2026-0143",date:"Jul 22, 2026",amount:"SAR 2,116",status:t("Pending"),statusStyle:pill("rgba(249,115,22,.1)","#F97316")},
      {id:"INV-2026-0128",date:"Jun 15, 2026",amount:"SAR 890",status:t("Paid"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")},
      {id:"INV-2026-0095",date:"Apr 8, 2026",amount:"SAR 1,450",status:t("Paid"),statusStyle:pill("rgba(10,94,215,.1)","#0A5ED7")}
    ];
    const svcHistory=[
      {date:"Jul 22",vehicle:"Camry",service:t("Maintenance")+" & "+t("Repair"),tech:"Yousef Al-Otaibi",cost:"SAR 2,116"},
      {date:"Jun 15",vehicle:"Camry",service:t("Oil Change"),tech:"Bandar Al-Qahtani",cost:"SAR 890"},
      {date:"Apr 8",vehicle:"Lexus",service:t("Multi-Point Inspection"),tech:"Yousef Al-Otaibi",cost:"SAR 1,450"},
      {date:"Feb 20",vehicle:"Camry",service:t("Tire Service"),tech:"Nasser Al-Dosari",cost:"SAR 680"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      navGroups,custStats,custVehicles,custInvoices,svcHistory,
      t:{backToCustomers:t("Back to Job Cards"),loyal:rtl?"عميل وفي":"Loyal Customer",message:rtl?"رسالة":"Message",newJob:rtl?"عمل جديد":"New Job",
        vehicles:t("Vehicles"),invoices:t("Invoices"),serviceHistory:t("Service History"),
        date:rtl?"التاريخ":"Date",vehicle:t("Vehicle"),service:t("Service"),technician:t("Technician"),cost:rtl?"التكلفة":"Cost"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer-Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                    ADMIN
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
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease", maxWidth: "1100px" }}>
              <div>
                <a href={"/customers"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                  <Icon name={V.backChev} size="14" />
                  {V.t?.backToCustomers}
                </a>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "14px", padding: "24px", display: "flex", alignItems: "center", gap: "20px" }}>
                <span style={{ width: "72px", height: "72px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "26px", fontWeight: "800", flexShrink: "0", boxShadow: "0 8px 20px rgba(10,94,215,.2)" }}>
                  A
                </span>
                <div style={{ flex: "1" }}>
                  <h1 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    Ahmed Al-Rashid
                  </h1>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "6px", flexWrap: "wrap" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "13px", color: "var(--text-muted)" }}>
                      <Icon name="Mail" size="13" />
                      ahmed@email.com
                    </span>
                    <span dir="ltr" style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "13px", color: "var(--text-muted)" }}>
                      <Icon name="Phone" size="13" />
                      +966 55 210 4471
                    </span>
                    <span style={{ padding: "3px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "11px", fontWeight: "600" }}>
                      {V.t?.loyal}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ height: "36px", padding: "0 14px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Icon name="MessageSquare" size="14" />
                    {V.t?.message}
                  </button>
                  <button style={{ height: "36px", padding: "0 14px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    <Icon name="Plus" size="14" />
                    {V.t?.newJob}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "16px" }}>
                {list(V.custStats).map((cs: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
                      <span style={css(cs?.iconStyle)}>
                        <Icon name={cs?.icon} size="16" />
                      </span>
                      <div>
                        <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {cs?.label}
                        </p>
                        <h3 style={{ margin: "2px 0 0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                          {cs?.value}
                        </h3>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Car" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.vehicles}
                    </h3>
                  </div>
                  {list(V.custVehicles).map((cv: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                        <span style={{ padding: "8px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                          <Icon name="Car" size="16" />
                        </span>
                        <div style={{ flex: "1" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {cv?.make}
                          </p>
                          <p dir="ltr" style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {cv?.plate}
                            {" · "}
                            {cv?.odo}
                          </p>
                        </div>
                        <span style={css(cv?.statusStyle)}>
                          {cv?.status}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Icon name="Receipt" size="16" style={{ color: "var(--salis-blue)" }} />
                    <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.invoices}
                    </h3>
                  </div>
                  {list(V.custInvoices).map((ci: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                        <div style={{ flex: "1" }}>
                          <p dir="ltr" style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                            {ci?.id}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                            {ci?.date}
                          </p>
                        </div>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {ci?.amount}
                        </span>
                        <span style={css(ci?.statusStyle)}>
                          {ci?.status}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
                <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="History" size="16" style={{ color: "var(--salis-blue)" }} />
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                    {V.t?.serviceHistory}
                  </h3>
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "10px 20px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.date}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.vehicle}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.service}
                      </th>
                      <th style={{ padding: "10px 16px", textAlign: "start", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.technician}
                      </th>
                      <th style={{ padding: "10px 20px", textAlign: "end", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        {V.t?.cost}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list(V.svcHistory).map((sh: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.02)"))} style={{ borderBottom: "1px solid var(--border-default)" }}>
                          <td style={{ padding: "12px 20px", fontSize: "13px", color: "var(--text-muted)" }}>
                            {sh?.date}
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                            {sh?.vehicle}
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                            {sh?.service}
                          </td>
                          <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-body)" }}>
                            {sh?.tech}
                          </td>
                          <td dir="ltr" style={{ padding: "12px 20px", textAlign: "end", fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {sh?.cost}
                          </td>
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerDetail);
