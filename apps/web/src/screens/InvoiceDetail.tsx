/**
 * InvoiceDetail — GENERATED from project/InvoiceDetail.dc.html by tools/dc2tsx.mjs.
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

class InvoiceDetail extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "dark",
    "lang": "en",
    "userName": "Khalid Al-Amri"
  };

  state={narrow:false,dark:null,lang:null,open:null,data:null};
  componentDidMount(){
    this._mq=window.matchMedia("(max-width:820px)");this._onMq=()=>this.setState({narrow:this._mq.matches});this._onMq();this._mq.addEventListener("change",this._onMq);import("@/dc/gms").then(m=>this.setState({data:m}));}
  componentWillUnmount(){ if(this._mq) this._mq.removeEventListener("change",this._onMq); }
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
          const on=it.r==="invoices";
          return {label:t(it.l),icon:g.icon,href:it.href||"#",
            style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")};
        })};
    });
    const params=new URLSearchParams(location.search);
    const id=params.get("id");
    const list=D?D.INVOICES:[];
    const i=list.find(x=>x.id===id)||list[0]||{id:"INV-2026-0142",cust:"Ahmed Al-Rashid",amount:"SAR 1,840",due:"Jul 28, 2026",status:"unpaid"};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:4px 12px;font-size:13px;font-weight:600;background:"+bg+";color:"+fg;
    const stMap={paid:pill("rgba(10,94,215,.1)","#0A5ED7"),unpaid:pill("rgba(100,116,139,.1)","#64748B"),overdue:pill("rgba(249,115,22,.1)","#F97316")};
    const total=parseFloat((i.amount.match(/[\d,]+/)||["0"])[0].replace(/,/g,""))||0;
    const subtotal=total/1.15,vat=total-subtotal;
    const fmt=n=>"SAR "+n.toLocaleString(undefined,{maximumFractionDigits:0});
    const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
    
    const LINES=(D&&D.INVOICE_LINES)||[], PAYS=(D&&D.INVOICE_PAYMENTS)||[];
    const sar2=n=>"SAR "+n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
    const lines=LINES.map(l=>({desc:rtl?l.ar:l.desc,part:l.part,qty:l.qty,unit:sar2(l.unit),total:sar2(l.qty*l.unit),
      kind:t(l.kind==="part"?"Part":"Labour"),
      kindPill:"display:inline-block;margin-top:3px;padding:1px 7px;border-radius:9999px;font-size:10px;font-weight:600;font-family:var(--font-action);"+(l.kind==="part"?"background:rgba(10,94,215,.1);color:var(--salis-blue)":"background:rgba(11,179,255,.12);color:#0BB3FF")}));
    const sub2=LINES.reduce((a,l)=>a+l.qty*l.unit,0), vat2=sub2*0.15, gross2=sub2+vat2;
    const paid2=PAYS.reduce((a,p)=>a+p.amount,0), bal2=gross2-paid2;
    const trow=(label,value,strong,accent)=>({label,value,size:strong?"15px":"12.5px",weight:strong?"800":"500",
      labelColor:strong?"var(--text-heading)":"var(--text-muted)",
      valColor:strong?(accent||"var(--salis-blue)"):"var(--text-heading)",
      rowStyle:"display:flex;align-items:baseline;justify-content:space-between;gap:12px;"+(strong?"padding-top:9px;border-top:1px solid var(--border-default)":"")});
    const pays=PAYS.map((p,ix)=>({method:rtl?p.ar_method:p.method,ref:p.ref,date:p.date,amount:sar2(p.amount),
      rowStyle:"display:flex;align-items:center;gap:11px;padding:12px 18px;"+(ix?"border-top:1px solid var(--border-default)":"")}));
    const NEWVALS={lines,pays,
      totals:[trow(t("Subtotal"),sar2(sub2)),trow(t("VAT")+" 15%",sar2(vat2)),trow(t("Total"),sar2(gross2),true),trow(t("Paid"),"\u2212 "+sar2(paid2)),trow(t("Balance due"),sar2(bal2),true,bal2>0?"#F97316":"var(--salis-blue)")],
      lineCount:LINES.length+" "+t("items"),
      botCols:this.state.narrow?"1fr":"1fr minmax(250px,290px)",
      meta:[{label:t("Customer"),value:t("Ahmed Al-Rashid"),sub:"+966 55 214 8890"},
            {label:t("Vehicle"),value:"Toyota Camry 2022",sub:"RUH 4821 · 58,420 km"},
            {label:t("Job card"),value:"JC-2026-0884",sub:t("Completed")},
            {label:t("Due date"),value:"28 "+t("July")+" 2026",sub:t("Net 14 days")}]};
    return { ...NEWVALS,
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ArrowRight":"ArrowLeft",
      themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      userName,userInitial:userName.trim()[0]||"K",navGroups,
      inv:{id:i.id,cust:i.cust,amount:i.amount,due:i.due,subtotal:fmt(subtotal),vat:fmt(vat),
        status:t(i.status[0].toUpperCase()+i.status.slice(1)),stStyle:stMap[i.status]},
      t:{linesH:t("Line items"),item:t("Item"),code:t("Code"),qty:t("Qty"),unitPrice:t("Unit price"),amount:t("Amount"),payH:t("Payments received"),remind:t("Send reminder"),issuedLine:t("Issued")+" 14 "+t("July")+" 2026",zatca:t("ZATCA-compliant e-invoice. Scan the QR to verify with the tax authority."),admin:roleLabel||t("ADMIN"),logout:t("Logout"),backLink:t("Invoices"),print:t("Print Job Card"),dueDate:t("Due Date"),subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Total")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Invoice-Detail" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
                    {" "}
                    <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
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
            <button onClick={V.toggleTheme} aria-label="Toggle theme" className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "18px", animation: "fadeUp .3s ease", maxWidth: "1000px" }}>
              <a href={"/invoices"} style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "13px", color: "var(--text-muted)" }}>
                <Icon name={V.backChev} size="14" />
                {V.t?.backLink}
              </a>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div>
                  <h1 dir="ltr" style={{ margin: "0", fontSize: "26px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                    {V.inv?.id}
                  </h1>
                  <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "14px" }}>
                    {V.inv?.cust}
                    {" · "}
                    {V.t?.issuedLine}
                  </p>
                </div>
                <div style={{ display: "flex", gap: "9px", alignItems: "center", flexWrap: "wrap" }}>
                  <span style={css(V.inv?.stStyle)}>
                    {V.inv?.status}
                  </span>
                  <button className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", gap: "7px", height: "36px", padding: "0 13px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                    <Icon name="Bell" size="15" />
                    {V.t?.remind}
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", padding: "0 14px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px" }}>
                    <Icon name="Printer" size="15" />
                    {V.t?.print}
                  </button>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: "12px" }}>
                {list(V.meta).map((m: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "13px 15px", borderRadius: "12px", background: "var(--surface-card)", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                      <p style={{ margin: "0", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)" }}>
                        {m?.label}
                      </p>
                      <p style={{ margin: "4px 0 0", fontSize: "13.5px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {m?.value}
                      </p>
                      <p style={{ margin: "1px 0 0", fontSize: "11.5px", color: "var(--text-muted)" }}>
                        {m?.sub}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                <div style={{ padding: "13px 18px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                  <p style={{ margin: "0", fontSize: "14.5px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                    {V.t?.linesH}
                  </p>
                  <span style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
                    {V.lineCount}
                  </span>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "560px" }}>
                    <thead>
                      <tr style={{ background: "var(--surface-inset)" }}>
                        <th style={{ textAlign: "start", padding: "9px 18px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.item}
                        </th>
                        <th style={{ textAlign: "start", padding: "9px 10px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.code}
                        </th>
                        <th style={{ textAlign: "end", padding: "9px 10px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.qty}
                        </th>
                        <th style={{ textAlign: "end", padding: "9px 10px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.unitPrice}
                        </th>
                        <th style={{ textAlign: "end", padding: "9px 18px", fontSize: "10.5px", fontWeight: "700", letterSpacing: ".05em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                          {V.t?.amount}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {list(V.lines).map((l: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <tr style={{ borderTop: "1px solid var(--border-default)" }}>
                            <td style={{ padding: "11px 18px" }}>
                              <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {l?.desc}
                              </p>
                              <span style={css(l?.kindPill)}>
                                {l?.kind}
                              </span>
                            </td>
                            <td style={{ padding: "11px 10px", fontSize: "11.5px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)", whiteSpace: "nowrap" }}>
                              {l?.part}
                            </td>
                            <td style={{ padding: "11px 10px", textAlign: "end", fontSize: "13px", color: "var(--text-body)", fontVariantNumeric: "tabular-nums" }}>
                              {l?.qty}
                            </td>
                            <td style={{ padding: "11px 10px", textAlign: "end", fontSize: "13px", color: "var(--text-body)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                              {l?.unit}
                            </td>
                            <td style={{ padding: "11px 18px", textAlign: "end", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                              {l?.total}
                            </td>
                          </tr>
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div style={css(`display:grid;grid-template-columns:${V.botCols ?? ""};gap:14px;align-items:start`)}>
                <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
                  <div style={{ padding: "13px 18px", borderBottom: "1px solid var(--border-default)" }}>
                    <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                      {V.t?.payH}
                    </p>
                  </div>
                  {list(V.pays).map((p: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(p?.rowStyle)}>
                        {" "}
                        <span style={{ width: "30px", height: "30px", borderRadius: "9px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                          <Icon name="CreditCard" size="14" />
                        </span>
                        {" "}
                        <div style={{ flex: "1", minWidth: "0" }}>
                          <p style={{ margin: "0", fontSize: "12.5px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {p?.method}
                          </p>
                          <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono,monospace)" }}>
                            {p?.ref}
                            {" · "}
                            {p?.date}
                          </p>
                        </div>
                        {" "}
                        <span style={{ fontSize: "13px", fontWeight: "700", color: "var(--text-heading)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                          {p?.amount}
                        </span>
                        {" "}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ border: "1px solid var(--border-default)", borderRadius: "14px", background: "var(--surface-card)", boxShadow: "var(--shadow-lg)", padding: "17px 19px", display: "flex", flexDirection: "column", gap: "9px" }}>
                  {list(V.totals).map((tt: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={css(tt?.rowStyle)}>
                        {" "}
                        <span style={css(`font-size:${tt?.size ?? ""};font-weight:${tt?.weight ?? ""};color:${tt?.labelColor ?? ""}`)}>
                          {tt?.label}
                        </span>
                        {" "}
                        <span style={css(`font-size:${tt?.size ?? ""};font-weight:${tt?.weight ?? ""};color:${tt?.valColor ?? ""};font-variant-numeric:tabular-nums;white-space:nowrap`)}>
                          {tt?.value}
                        </span>
                        {" "}
                      </div>
                    </React.Fragment>
                  ))}
                  <div style={{ marginTop: "5px", padding: "10px 12px", borderRadius: "10px", background: "rgba(10,94,215,.06)", display: "flex", gap: "8px", alignItems: "flex-start" }}>
                    <Icon name="QrCode" size="14" style={{ color: "var(--salis-blue)", flexShrink: "0", marginTop: "1px" }} />
                    <p style={{ margin: "0", fontSize: "11px", lineHeight: "1.5", color: "var(--text-body)" }}>
                      {V.t?.zatca}
                    </p>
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

export default withScreenRuntime(InvoiceDetail);
