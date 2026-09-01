/**
 * InvoiceDetailMobile — GENERATED from project/InvoiceDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class InvoiceDetailMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,data:null};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",D=this.state.data;
    const t=s=>rtl&&D?(D.AR[s]||s):s;
    const params=new URLSearchParams(location.search);
    const id=params.get("id");
    const list=D?D.INVOICES:[];
    const i=list.find(x=>x.id===id)||list[0]||{id:"INV-2026-0142",cust:"Ahmed Al-Rashid",amount:"SAR 1,840",due:"Jul 28, 2026",status:"unpaid"};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:12px;font-weight:600;background:"+bg+";color:"+fg;
    const stMap={paid:pill("rgba(10,94,215,.1)","#0A5ED7"),unpaid:pill("rgba(100,116,139,.1)","#64748B"),overdue:pill("rgba(249,115,22,.1)","#F97316")};
    const total=parseFloat((i.amount.match(/[\d,]+/)||["0"])[0].replace(/,/g,""))||0;
    const subtotal=total/1.15,vat=total-subtotal;
    const fmt=n=>"SAR "+n.toLocaleString(undefined,{maximumFractionDigits:0});
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ArrowRight":"ArrowLeft",
      themeIcon:dark?"Sun":"Moon",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      inv:{id:i.id,cust:i.cust,amount:i.amount,due:i.due,subtotal:fmt(subtotal),vat:fmt(vat),
        status:t(i.status[0].toUpperCase()+i.status.slice(1)),stStyle:stMap[i.status]},
      t:{dueDate:t("Due Date"),subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Total"),print:t("Print Job Card")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Invoice-Detail-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)" }}>
          <a href={"/invoices"} aria-label="Back" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", color: "var(--text-primary)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <p dir="ltr" style={{ margin: "0", flex: "1", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", fontFamily: "var(--font-mono)" }}>
            {V.inv?.id}
          </p>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
              <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.inv?.cust}
              </p>
              <span style={css(V.inv?.stStyle)}>
                {V.inv?.status}
              </span>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                <span>
                  {V.t?.dueDate}
                </span>
                <span style={{ color: "var(--text-heading)" }}>
                  {V.inv?.due}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)", paddingTop: "10px", borderTop: "1px solid var(--border-default)" }}>
                <span>
                  {V.t?.subtotal}
                </span>
                <span dir="ltr">
                  {V.inv?.subtotal}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", color: "var(--text-muted)" }}>
                <span>
                  {V.t?.vat}
                </span>
                <span dir="ltr">
                  {V.inv?.vat}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)", paddingTop: "8px", borderTop: "1px solid var(--border-default)" }}>
                <span>
                  {V.t?.total}
                </span>
                <span dir="ltr">
                  {V.inv?.amount}
                </span>
              </div>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", height: "46px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              <Icon name="Printer" size="16" />
              {V.t?.print}
            </button>
          </div>
        </main>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(InvoiceDetailMobile);
