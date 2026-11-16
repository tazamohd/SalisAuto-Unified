/**
 * CustomerDetailMobile — GENERATED from project/CustomerDetail.Mobile.dc.html by tools/dc2tsx.mjs.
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

class CustomerDetailMobile extends DCLogic<Props, any> {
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
    const list=D?D.CUSTOMERS:[];
    const c=list.find(x=>x.name===id)||list[0]||{name:"Ahmed Al-Rashid",phone:"+966 55 210 4471",vehicles:2,spent:"SAR 12,840",last:"2 weeks ago"};
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
    const vehicles=(D?D.VEHICLES:[]).filter(v=>v.owner===c.name).map(v=>({plate:v.plate,make:v.make,
      status:v.status==="service"?t("In Service"):t("Active"),
      stStyle:v.status==="service"?pill("rgba(249,115,22,.1)","#F97316"):pill("rgba(10,94,215,.1)","#0A5ED7")}));
    return {
      rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ArrowRight":"ArrowLeft",
      themeIcon:dark?"Sun":"Moon",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      cust:{name:c.name,initial:c.name[0],phone:c.phone,vehicles:c.vehicles,spent:c.spent,last:c.last==="In Service"?t("In Service"):c.last},
      vehicles,
      t:{vehiclesCount:t("Vehicles Count"),totalSpent:t("Total Spent"),lastVisit:t("Last Visit"),vehicles:t("Vehicles")}
    };
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer-Detail-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)" }}>
          <a href={"/customers"} aria-label="Back" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", color: "var(--text-primary)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <p style={{ margin: "0", flex: "1", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {V.cust?.name}
          </p>
          <button onClick={V.toggleTheme} aria-label="Toggle theme" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "18px", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ width: "48px", height: "48px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "17px", fontWeight: "700", flexShrink: "0" }}>
                {V.cust?.initial}
              </span>
              <div>
                <p style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.cust?.name}
                </p>
                <p dir="ltr" style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                  {V.cust?.phone}
                </p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "10px" }}>
              <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.vehiclesCount}
                </p>
                <h3 style={{ margin: "6px 0 0", fontSize: "16px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                  {V.cust?.vehicles}
                </h3>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.totalSpent}
                </p>
                <h3 dir="ltr" style={{ margin: "6px 0 0", fontSize: "13px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--salis-blue)" }}>
                  {V.cust?.spent}
                </h3>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "12px", padding: "12px", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.lastVisit}
                </p>
                <h3 style={{ margin: "6px 0 0", fontSize: "12px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
                  {V.cust?.last}
                </h3>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "16px", border: "1px solid var(--border-default)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.vehicles}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {list(V.vehicles).map((v: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                      <div>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {v?.plate}
                        </span>
                        <span style={{ marginInlineStart: "8px", fontSize: "12px", color: "var(--text-body)" }}>
                          {v?.make}
                        </span>
                      </div>
                      <span style={css(v?.stStyle)}>
                        {v?.status}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerDetailMobile);
