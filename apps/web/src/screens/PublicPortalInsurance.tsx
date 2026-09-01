/**
 * PublicPortalInsurance — GENERATED from project/PublicPortal.Insurance.dc.html by tools/dc2tsx.mjs.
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

class PublicPortalInsurance extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.props.lang??"en";const rtl=lang==="ar";
const navLinks=[{label:"Home",href:"/public-portal/landing",color:"var(--text-body)"},{label:"About",href:"/public-portal/about",color:"var(--text-body)"},{label:"Services",href:"/public-portal/services",color:"var(--text-body)"},{label:"Marketplace",href:"/public-portal/marketplace",color:"var(--text-body)"},{label:"Contact",href:"/public-portal/contact",color:"var(--text-body)"},{label:"Blog",href:"/public-portal/blog",color:"var(--text-body)"}];
const extra={t:{}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},navLinks,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="PublicPortal-Insurance" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "64px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 40px", display: "flex", alignItems: "center", gap: "16px", position: "sticky", top: "0", zIndex: "10" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "32px", height: "32px", objectFit: "contain" }} />
            <span style={{ fontSize: "16px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <nav style={{ flex: "1", display: "flex", alignItems: "center", gap: "24px", justifyContent: "center" }}>
            {list(V.navLinks).map((nl: any, $index: number) => (
              <React.Fragment key={$index}>
                <a href={nl?.href} className={cx(undefined, pseudo("hover", "color:var(--salis-blue)"))} style={css(`font-size:13px;font-weight:500;color:${nl?.color ?? ""};text-decoration:none;transition:color .15s`)}>
                  {nl?.label}
                </a>
              </React.Fragment>
            ))}
          </nav>
          <div style={{ display: "flex", gap: "8px" }}>
            <button onClick={V.toggleTheme} style={{ width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
            <a href={"/login"} style={{ display: "inline-flex", alignItems: "center", height: "36px", padding: "0 16px", borderRadius: "8px", border: "none", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "13px", textDecoration: "none" }}>
              Sign In
            </a>
          </div>
        </header>
        <main style={{ flex: "1" }}>
          <div style={{ padding: "60px 40px", maxWidth: "800px", margin: "0 auto", animation: "fadeUp .3s ease" }}>
            <h1 style={{ margin: "0 0 8px", fontSize: "40px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
              Vehicle Insurance
            </h1>
            <p style={{ margin: "0 0 32px", fontSize: "16px", color: "var(--text-muted)" }}>
              Comprehensive and third-party coverage for your vehicles
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "2px solid var(--salis-blue)" }}>
                <span style={{ display: "inline-flex", alignItems: "center", borderRadius: "9999px", padding: "4px 12px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", fontSize: "12px", fontWeight: "600", marginBottom: "12px" }}>
                  Popular
                </span>
                <h3 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Comprehensive
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
                  Full coverage including accidents, theft, and natural disasters
                </p>
                <p style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--salis-blue)" }}>
                  SAR 2,400
                  <span style={{ fontSize: "14px", fontWeight: "400", color: "var(--text-muted)" }}>
                    /year
                  </span>
                </p>
                <button style={{ width: "100%", height: "44px", marginTop: "16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px" }}>
                  Get Quote
                </button>
              </div>
              <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "12px 0 6px", fontSize: "20px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Third Party
                </h3>
                <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--text-muted)" }}>
                  Mandatory coverage for third-party liability
                </p>
                <p style={{ margin: "0", fontSize: "28px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                  SAR 850
                  <span style={{ fontSize: "14px", fontWeight: "400", color: "var(--text-muted)" }}>
                    /year
                  </span>
                </p>
                <button style={{ width: "100%", height: "44px", marginTop: "16px", border: "1.5px solid var(--salis-blue)", borderRadius: "8px", background: "none", color: "var(--salis-blue)", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px" }}>
                  Get Quote
                </button>
              </div>
            </div>
          </div>
        </main>
        <footer style={{ background: "var(--surface-sidebar)", borderTop: "1px solid var(--border-default)", padding: "40px", display: "flex", gap: "60px", flexWrap: "wrap" }}>
          <div style={{ minWidth: "200px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
              <span style={{ fontSize: "14px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
                SALIS AUTO
              </span>
            </div>
            <p style={{ margin: "0", fontSize: "12px", color: "var(--text-muted)", maxWidth: "240px" }}>
              Integrated automotive workshop management system for Saudi Arabia.
            </p>
          </div>
          <div>
            <p style={{ margin: "0 0 10px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
              Product
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Features
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Pricing
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Marketplace
              </a>
            </div>
          </div>
          <div>
            <p style={{ margin: "0 0 10px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
              Company
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                About
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Contact
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Blog
              </a>
            </div>
          </div>
          <div>
            <p style={{ margin: "0 0 10px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
              Support
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Help Center
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                FAQ
              </a>
              <a style={{ fontSize: "13px", color: "var(--text-body)" }}>
                Terms
              </a>
            </div>
          </div>
        </footer>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(PublicPortalInsurance);
