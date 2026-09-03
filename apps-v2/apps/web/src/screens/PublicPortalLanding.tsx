/**
 * PublicPortalLanding — GENERATED from project/PublicPortal.Landing.dc.html by tools/dc2tsx.mjs.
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

class PublicPortalLanding extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.props.lang??"en";const rtl=lang==="ar";
const navLinks=[{label:"Home",href:"/public-portal/landing",color:"var(--text-body)"},{label:"About",href:"/public-portal/about",color:"var(--text-body)"},{label:"Services",href:"/public-portal/services",color:"var(--text-body)"},{label:"Marketplace",href:"/public-portal/marketplace",color:"var(--text-body)"},{label:"Contact",href:"/public-portal/contact",color:"var(--text-body)"},{label:"Blog",href:"/public-portal/blog",color:"var(--text-body)"}];
const ic=(bg,fg)=>"padding:12px;border-radius:14px;background:"+bg+";color:"+fg+";display:inline-flex";
const features=[
  {title:"Job Card Management",desc:"Complete workflow from check-in to delivery with real-time tracking.",icon:"ClipboardList",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
  {title:"Inventory Control",desc:"Smart parts management with auto-reorder and supplier integration.",icon:"Package",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")},
  {title:"ZATCA E-Invoicing",desc:"Fully compliant Saudi electronic invoicing with QR codes.",icon:"Receipt",iconStyle:ic("rgba(249,115,22,.1)","#F97316")},
  {title:"Fleet Management",desc:"Multi-vehicle accounts with contract tracking and SLA monitoring.",icon:"Truck",iconStyle:ic("rgba(11,31,59,.1)","#0B1F3B")},
  {title:"AI Assistant",desc:"Intelligent insights, automated reports, and smart scheduling.",icon:"Sparkles",iconStyle:ic("rgba(10,94,215,.1)","#0A5ED7")},
  {title:"Multi-Branch",desc:"Centralized management across all your workshop locations.",icon:"MapPin",iconStyle:ic("rgba(11,179,255,.1)","#0BB3FF")}
];
const extra={features,t:{badge:"Automotive ERP for Saudi Arabia",hero:"Manage Your Workshop with Confidence",heroDesc:"SALIS AUTO is the all-in-one garage management system built for Saudi workshops — from single bays to franchise networks."}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},navLinks,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="PublicPortal-Landing" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ padding: "80px 40px", textAlign: "center", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: "0", right: "0", width: "600px", height: "600px", borderRadius: "50%", background: "radial-gradient(circle,rgba(10,94,215,.06),transparent 70%)", filter: "blur(64px)" }} />
            <div style={{ position: "relative", maxWidth: "720px", margin: "0 auto", animation: "fadeUp .4s ease" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 14px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", fontSize: "13px", fontWeight: "600", marginBottom: "16px" }}>
                {V.t?.badge}
              </span>
              <h1 style={{ margin: "0", fontSize: "52px", fontFamily: "var(--font-display)", fontWeight: "900", lineHeight: "1.1", background: "var(--salis-gradient-r)", WebkitBackgroundClip: "text", backgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                {V.t?.hero}
              </h1>
              <p style={{ margin: "20px auto 0", fontSize: "18px", color: "var(--text-muted)", maxWidth: "540px", lineHeight: "1.6" }}>
                {V.t?.heroDesc}
              </p>
              <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "32px" }}>
                <a href={"/register"} style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "48px", padding: "0 28px", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", textDecoration: "none", boxShadow: "0 8px 24px rgba(10,94,215,.3)" }}>
                  Get Started
                </a>
                <a style={{ display: "inline-flex", alignItems: "center", gap: "8px", height: "48px", padding: "0 28px", borderRadius: "10px", border: "1.5px solid var(--salis-blue)", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "15px", textDecoration: "none", cursor: "pointer" }}>
                  Book a Demo
                </a>
              </div>
            </div>
          </div>
          <div style={{ padding: "60px 40px", maxWidth: "1100px", margin: "0 auto" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "24px" }}>
              {list(V.features).map((f: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div className={cx(undefined, pseudo("hover", "border-color:rgba(10,94,215,.3);box-shadow:var(--shadow-lg)"))} style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", transition: "all .2s ease" }}>
                    <span style={css(f?.iconStyle)}>
                      <Icon name={f?.icon} size="22" />
                    </span>
                    <h3 style={{ margin: "14px 0 6px", fontSize: "17px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {f?.title}
                    </h3>
                    <p style={{ margin: "0", fontSize: "13px", color: "var(--text-muted)", lineHeight: "1.5" }}>
                      {f?.desc}
                    </p>
                  </div>
                </React.Fragment>
              ))}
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

export default withScreenRuntime(PublicPortalLanding);
