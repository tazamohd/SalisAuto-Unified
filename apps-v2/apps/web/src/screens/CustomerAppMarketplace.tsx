/**
 * CustomerAppMarketplace — GENERATED from project/CustomerApp.Marketplace.dc.html by tools/dc2tsx.mjs.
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

class CustomerAppMarketplace extends DCLogic<Props, any> {
state={dark:null,lang:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar";const t=s=>s;
const categories=["All","Oil & Filters","Brakes","Tires","Battery","Accessories"];
const products=[{name:"Oil Filter (Toyota)",price:"SAR 45",icon:"Droplets",bg:"linear-gradient(135deg,rgba(10,94,215,.06),rgba(11,179,255,.06))",fg:"#0A5ED7"},{name:"Brake Pads (Front)",price:"SAR 310",icon:"Disc",bg:"linear-gradient(135deg,rgba(249,115,22,.06),rgba(10,94,215,.04))",fg:"#F97316"},{name:"Air Filter",price:"SAR 95",icon:"Wind",bg:"linear-gradient(135deg,rgba(11,179,255,.06),rgba(10,94,215,.06))",fg:"#0BB3FF"},{name:"Spark Plug Set",price:"SAR 140",icon:"Zap",bg:"linear-gradient(135deg,rgba(11,31,59,.06),rgba(10,94,215,.04))",fg:"#0B1F3B"}];
const extra={categories,products,t:{title:"Marketplace",search:"Search parts..."}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="CustomerApp-Marketplace" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "32px", height: "32px", objectFit: "contain" }} />
          <span style={{ fontSize: "15px", fontWeight: "700", color: "var(--text-heading)", flex: "1" }}>
            SALIS AUTO
          </span>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
          <button style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
            <Icon name="Bell" size="16" />
            <span style={{ position: "absolute", top: "5px", right: "6px", width: "7px", height: "7px", borderRadius: "50%", background: "var(--salis-orange)", border: "2px solid var(--surface-sidebar)" }} />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <h2 style={{ margin: "0", fontSize: "20px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              {V.t?.title}
            </h2>
            <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <Icon name="Search" size="15" style={{ position: "absolute", insetInlineStart: "12px", color: "var(--text-muted)" }} />
              <input placeholder={V.t?.search} style={{ width: "100%", height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "32px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
            </span>
            <div className={"hscroll"} style={{ display: "flex", gap: "8px", overflowX: "auto", margin: "0 -16px", padding: "0 16px" }}>
              {list(V.categories).map((c: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button style={{ height: "32px", padding: "0 14px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-body)", whiteSpace: "nowrap", flexShrink: "0" }}>
                    {c}
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {list(V.products).map((p: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "14px", overflow: "hidden", border: "1px solid var(--border-default)" }}>
                    <div style={css(`height:100px;background:${p?.bg ?? ""};display:flex;align-items:center;justify-content:center`)}>
                      <Icon name={p?.icon} size="32" style={css(`color:${p?.fg ?? ""};opacity:.3`)} />
                    </div>
                    <div style={{ padding: "10px" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                        {p?.name}
                      </p>
                      <p dir="ltr" style={{ margin: "4px 0 0", fontSize: "14px", fontFamily: "var(--font-mono)", fontWeight: "700", color: "var(--salis-blue)" }}>
                        {p?.price}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid var(--border-default)", background: "var(--surface-sidebar)", padding: "4px 0 8px" }}>
          <a href={"/customer-app/home"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--salis-blue)", textDecoration: "none" }}>
            <Icon name="Home" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "600" }}>
              Home
            </span>
          </a>
          <a href={"/customer-app/garage"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Car" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Garage
            </span>
          </a>
          <a href={"/customer-app/appointments"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="Calendar" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Appointments
            </span>
          </a>
          <a href={"/customer-app/service-tracking"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="MapPin" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Track
            </span>
          </a>
          <a href={"/customer-app/profile"} style={{ flex: "1", display: "flex", flexDirection: "column", alignItems: "center", gap: "3px", padding: "8px 0", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", textDecoration: "none" }}>
            <Icon name="User" size="20" />
            <span style={{ fontSize: "10px", fontWeight: "400" }}>
              Profile
            </span>
          </a>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerAppMarketplace);
