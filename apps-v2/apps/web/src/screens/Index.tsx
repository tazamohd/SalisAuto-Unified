/**
 * Index — GENERATED from project/Index.dc.html by tools/dc2tsx.mjs.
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

class Index extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "ar"
  };

  state={dark:null,lang:null};
  componentDidMount(){
    window.filterScreens=(v)=>{
      const q=(v||"").trim().toLowerCase();
      let anyVisible=false;
      document.querySelectorAll(".grp").forEach(g=>{
        let shown=0;
        g.querySelectorAll(".scard").forEach(c=>{
          const hit=!q||(c.dataset.name||"").includes(q);
          c.classList.toggle("hide",!hit);
          if(hit) shown++;
        });
        g.classList.toggle("hide",shown===0);
        if(shown>0) anyVisible=true;
      });
      const e=document.getElementById("empty");
      if(e) e.style.display=anyVisible?"none":"block";
    };
  }
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar";
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
      t:{filter:rtl?"تصفية الشاشات...":"Filter screens..."},
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Screen Index" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "60px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 32px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)", position: "sticky", top: "0", zIndex: "10" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "30px", height: "30px", objectFit: "contain" }} />
            <span style={{ fontSize: "15px", fontWeight: "800", fontFamily: "var(--font-display)", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            <span className={"i-en"}>
              Screen Index
            </span>
            <span className={"i-ar"}>
              فهرس الشاشات
            </span>
          </span>
          <div style={{ flex: "1" }} />
          <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Icon name="Search" size="14" style={{ position: "absolute", insetInlineStart: "11px", color: "var(--text-muted)" }} />
            <input id="q" placeholder={V.t?.filter} onInput={(event: any) => { const self = event.currentTarget; (0, function (this: any) { filterScreens(this.value) }).call(self); }} style={{ width: "260px", height: "36px", borderRadius: "9px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "31px", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
          </span>
          <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ height: "34px", padding: "0 11px", borderRadius: "9px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500" }}>
            <Icon name="Globe" size="14" />
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "34px", height: "34px", borderRadius: "9px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <div style={{ padding: "32px", display: "flex", flexDirection: "column", gap: "28px", animation: "fadeUp .3s ease", maxWidth: "1400px", margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
            <div style={{ flex: "1", minWidth: "280px" }}>
              <h1 style={{ margin: "0", fontSize: "32px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Screen Index
                </span>
                <span className={"i-ar"}>
                  فهرس الشاشات
                </span>
              </h1>
              <p style={{ margin: "6px 0 0", fontSize: "14px", color: "var(--text-muted)", textWrap: "pretty" }}>
                <span className={"i-en"}>
                  Every screen in the SALIS AUTO design system. Click a card for the desktop view; the phone icon opens its mobile counterpart.
                </span>
                <span className={"i-ar"}>
                  كل شاشة في نظام تصميم سالِس أوتو. اضغط على البطاقة لعرض سطح المكتب، وأيقونة الجوال تفتح نسخة الجوال.
                </span>
              </p>
            </div>
            <div style={{ display: "flex", gap: "12px" }}>
              <div style={{ padding: "14px 20px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                  302
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  <span className={"i-en"}>
                    Total Screens
                  </span>
                  <span className={"i-ar"}>
                    إجمالي الشاشات
                  </span>
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--salis-blue)" }}>
                  190
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  <span className={"i-en"}>
                    Desktop
                  </span>
                  <span className={"i-ar"}>
                    سطح المكتب
                  </span>
                </p>
              </div>
              <div style={{ padding: "14px 20px", borderRadius: "13px", background: "var(--surface-card)", border: "1px solid var(--border-default)", textAlign: "center" }}>
                <p style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "#0BB3FF" }}>
                  112
                </p>
                <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  <span className={"i-en"}>
                    Mobile
                  </span>
                  <span className={"i-ar"}>
                    الجوال
                  </span>
                </p>
              </div>
            </div>
          </div>
          <p id="empty" style={{ margin: "0", display: "none", fontSize: "14px", color: "var(--text-muted)" }}>
            <span className={"i-en"}>
              No screens match that filter.
            </span>
            <span className={"i-ar"}>
              لا توجد شاشات مطابقة.
            </span>
          </p>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Home" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Overview
                </span>
                <span className={"i-ar"}>
                  نظرة عامة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                1
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="dashboard dashboard لوحة التحكم" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/dashboard"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Dashboard
                  </span>
                  <span className={"i-ar"}>
                    لوحة التحكم
                  </span>
                </a>
                <a href={"/dashboard"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Wrench" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Operations
                </span>
                <span className={"i-ar"}>
                  العمليات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                4
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="job cards jobcards بطاقات العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/job-cards"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Job Cards
                  </span>
                  <span className={"i-ar"}>
                    بطاقات العمل
                  </span>
                </a>
                <a href={"/job-cards"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="appointments appointments المواعيد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/appointments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Appointments
                  </span>
                  <span className={"i-ar"}>
                    المواعيد
                  </span>
                </a>
                <a href={"/appointments"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="appointment calendar appointmentcalendar تقويم المواعيد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/appointment-calendar"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Appointment Calendar
                  </span>
                  <span className={"i-ar"}>
                    تقويم المواعيد
                  </span>
                </a>
                <a href={"/appointment-calendar"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="estimates estimates عروض الأسعار" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/estimates"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Estimates
                  </span>
                  <span className={"i-ar"}>
                    عروض الأسعار
                  </span>
                </a>
                <a href={"/estimates"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Users" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Customers & Vehicles
                </span>
                <span className={"i-ar"}>
                  العملاء والمركبات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                4
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="customers customers العملاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customers"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customers
                  </span>
                  <span className={"i-ar"}>
                    العملاء
                  </span>
                </a>
                <a href={"/customers"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="vehicles vehicles المركبات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/vehicles"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Vehicles
                  </span>
                  <span className={"i-ar"}>
                    المركبات
                  </span>
                </a>
                <a href={"/vehicles"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="customer feedback customerfeedback ملاحظات العملاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-feedback"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer Feedback
                  </span>
                  <span className={"i-ar"}>
                    ملاحظات العملاء
                  </span>
                </a>
                <a href={"/customer-feedback"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="fleet management fleetmanagement إدارة الأسطول" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/fleet-management"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Fleet Management
                  </span>
                  <span className={"i-ar"}>
                    إدارة الأسطول
                  </span>
                </a>
                <a href={"/fleet-management"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Package" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Inventory
                </span>
                <span className={"i-ar"}>
                  المخزون
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                2
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="inventory inventory المخزون" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/inventory"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Inventory
                  </span>
                  <span className={"i-ar"}>
                    المخزون
                  </span>
                </a>
                <a href={"/inventory"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="parts supply network partssupplynetwork شبكة توريد القطع" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-supply-network"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Parts Supply Network
                  </span>
                  <span className={"i-ar"}>
                    شبكة توريد القطع
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Network" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Parts Network
                </span>
                <span className={"i-ar"}>
                  شبكة القطع
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                7
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="parts network partsnetwork شبكة القطع" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Parts Network
                  </span>
                  <span className={"i-ar"}>
                    شبكة القطع
                  </span>
                </a>
              </div>
              <div data-name="network · send request partsnetwork.sendrequest الشبكة · إرسال طلب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/send-request"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · Send Request
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · إرسال طلب
                  </span>
                </a>
              </div>
              <div data-name="network · my requests partsnetwork.requests الشبكة · طلباتي" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/requests"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · My Requests
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · طلباتي
                  </span>
                </a>
              </div>
              <div data-name="network · incoming partsnetwork.incoming الشبكة · الطلبات الواردة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/incoming"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · Incoming
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · الطلبات الواردة
                  </span>
                </a>
              </div>
              <div data-name="network · quotations partsnetwork.quotations الشبكة · عروض الأسعار" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/quotations"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · Quotations
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · عروض الأسعار
                  </span>
                </a>
              </div>
              <div data-name="network · orders partsnetwork.orders الشبكة · الطلبات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/orders"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · Orders
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · الطلبات
                  </span>
                </a>
              </div>
              <div data-name="network · members partsnetwork.members الشبكة · الأعضاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/parts-network/members"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Network · Members
                  </span>
                  <span className={"i-ar"}>
                    الشبكة · الأعضاء
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Plug" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Diagnostics, Integrations & Access
                </span>
                <span className={"i-ar"}>
                  التشخيص والتكاملات والصلاحيات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                8
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="customer approval · e-signature customerapproval اعتماد العميل · التوقيع الإلكتروني" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-approval"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer Approval · E-Signature
                  </span>
                  <span className={"i-ar"}>
                    اعتماد العميل · التوقيع الإلكتروني
                  </span>
                </a>
              </div>
              <div data-name="technician knowledge base techniciankb قاعدة معرفة الفنيين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/technician-kb"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Technician Knowledge Base
                  </span>
                  <span className={"i-ar"}>
                    قاعدة معرفة الفنيين
                  </span>
                </a>
              </div>
              <div data-name="obd-ii live diagnostics obddiagnostics التشخيص المباشر obd-ii" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/obddiagnostics"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    OBD-II Live Diagnostics
                  </span>
                  <span className={"i-ar"}>
                    التشخيص المباشر OBD-II
                  </span>
                </a>
              </div>
              <div data-name="oem diagnostic software oemintegrations برامج التشخيص من الشركات المصنّعة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/oemintegrations"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    OEM Diagnostic Software
                  </span>
                  <span className={"i-ar"}>
                    برامج التشخيص من الشركات المصنّعة
                  </span>
                </a>
              </div>
              <div data-name="system integrations systemintegrations تكاملات الأنظمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/system-integrations"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    System Integrations
                  </span>
                  <span className={"i-ar"}>
                    تكاملات الأنظمة
                  </span>
                </a>
              </div>
              <div data-name="rbac specification rbacspec مواصفات التحكم بالوصول" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/rbacspec"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    RBAC Specification
                  </span>
                  <span className={"i-ar"}>
                    مواصفات التحكم بالوصول
                  </span>
                </a>
              </div>
              <div data-name="approval inbox approvalinbox صندوق الاعتمادات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/approval-inbox"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Approval Inbox
                  </span>
                  <span className={"i-ar"}>
                    صندوق الاعتمادات
                  </span>
                </a>
              </div>
              <div data-name="diagnostic report diagnosticreport تقرير التشخيص" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/diagnostic-report"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Diagnostic Report · Routing
                  </span>
                  <span className={"i-ar"}>
                    تقرير التشخيص · التمرير
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="HardHat" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Team
                </span>
                <span className={"i-ar"}>
                  الفريق
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                3
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="technicians technicians الفنيون" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/technicians"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Technicians
                  </span>
                  <span className={"i-ar"}>
                    الفنيون
                  </span>
                </a>
                <a href={"/technicians"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="technician schedule technicianschedule جدول الفنيين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/technician-schedule"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Technician Schedule
                  </span>
                  <span className={"i-ar"}>
                    جدول الفنيين
                  </span>
                </a>
                <a href={"/technician-schedule"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="hr & payroll hrpayroll الموارد البشرية والرواتب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/hrpayroll"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    HR & Payroll
                  </span>
                  <span className={"i-ar"}>
                    الموارد البشرية والرواتب
                  </span>
                </a>
                <a href={"/hrpayroll"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="CreditCard" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Finance
                </span>
                <span className={"i-ar"}>
                  المالية
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                4
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="invoices invoices الفواتير" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/invoices"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Invoices
                  </span>
                  <span className={"i-ar"}>
                    الفواتير
                  </span>
                </a>
                <a href={"/invoices"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="payments payments المدفوعات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/payments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Payments
                  </span>
                  <span className={"i-ar"}>
                    المدفوعات
                  </span>
                </a>
                <a href={"/payments"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="reports reports التقارير" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Reports
                  </span>
                  <span className={"i-ar"}>
                    التقارير
                  </span>
                </a>
                <a href={"/reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="reports & analytics reportsanalytics التقارير والتحليلات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/reports-analytics"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Reports & Analytics
                  </span>
                  <span className={"i-ar"}>
                    التقارير والتحليلات
                  </span>
                </a>
                <a href={"/reports-analytics"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Settings" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  System
                </span>
                <span className={"i-ar"}>
                  النظام
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                7
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="subscription subscription الاشتراك" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/subscription"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Subscription
                  </span>
                  <span className={"i-ar"}>
                    الاشتراك
                  </span>
                </a>
                <a href={"/subscription"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="notification center notificationcenter مركز الإشعارات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/notification-center"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Notification Center
                  </span>
                  <span className={"i-ar"}>
                    مركز الإشعارات
                  </span>
                </a>
                <a href={"/notification-center"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="global search globalsearch البحث الشامل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/global-search"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Global Search
                  </span>
                  <span className={"i-ar"}>
                    البحث الشامل
                  </span>
                </a>
                <a href={"/global-search"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="settings settings الإعدادات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/settings"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Settings
                  </span>
                  <span className={"i-ar"}>
                    الإعدادات
                  </span>
                </a>
                <a href={"/settings"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="advanced settings advancedsettings الإعدادات المتقدمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/advanced-settings"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Advanced Settings
                  </span>
                  <span className={"i-ar"}>
                    الإعدادات المتقدمة
                  </span>
                </a>
                <a href={"/advanced-settings"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="backup & restore backup النسخ والاستعادة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/backup"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Backup & Restore
                  </span>
                  <span className={"i-ar"}>
                    النسخ والاستعادة
                  </span>
                </a>
                <a href={"/backup"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="profile profile الملف الشخصي" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/profile"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Profile
                  </span>
                  <span className={"i-ar"}>
                    الملف الشخصي
                  </span>
                </a>
                <a href={"/profile"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Target" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  CRM & Marketing
                </span>
                <span className={"i-ar"}>
                  إدارة العلاقات والتسويق
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                9
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="lead pipeline leadpipeline مسار العملاء المحتملين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/lead-pipeline"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Lead Pipeline
                  </span>
                  <span className={"i-ar"}>
                    مسار العملاء المحتملين
                  </span>
                </a>
                <a href={"/lead-pipeline"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="opportunities opportunities الفرص" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/opportunities"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Opportunities
                  </span>
                  <span className={"i-ar"}>
                    الفرص
                  </span>
                </a>
                <a href={"/opportunities"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="campaigns campaigns الحملات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/campaigns"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Campaigns
                  </span>
                  <span className={"i-ar"}>
                    الحملات
                  </span>
                </a>
                <a href={"/campaigns"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="customer segments customersegments شرائح العملاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-segments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer Segments
                  </span>
                  <span className={"i-ar"}>
                    شرائح العملاء
                  </span>
                </a>
                <a href={"/customer-segments"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="crm tasks crmtasks مهام إدارة العلاقات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/crmtasks"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    CRM Tasks
                  </span>
                  <span className={"i-ar"}>
                    مهام إدارة العلاقات
                  </span>
                </a>
                <a href={"/crmtasks"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="email marketing emailmarketing التسويق بالبريد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/email-marketing"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Email Marketing
                  </span>
                  <span className={"i-ar"}>
                    التسويق بالبريد
                  </span>
                </a>
                <a href={"/email-marketing"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="sms campaigns smscampaigns حملات الرسائل النصية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/smscampaigns"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    SMS Campaigns
                  </span>
                  <span className={"i-ar"}>
                    حملات الرسائل النصية
                  </span>
                </a>
                <a href={"/smscampaigns"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="whatsapp campaigns whatsappcampaigns حملات واتساب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/whats-app-campaigns"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    WhatsApp Campaigns
                  </span>
                  <span className={"i-ar"}>
                    حملات واتساب
                  </span>
                </a>
                <a href={"/whats-app-campaigns"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="crm calendar crmcalendar تقويم إدارة العلاقات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/crmcalendar"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    CRM Calendar
                  </span>
                  <span className={"i-ar"}>
                    تقويم إدارة العلاقات
                  </span>
                </a>
                <a href={"/crmcalendar"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Calculator" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Accounting
                </span>
                <span className={"i-ar"}>
                  المحاسبة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                8
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="chart of accounts chartofaccounts دليل الحسابات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/chart-of-accounts"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Chart of Accounts
                  </span>
                  <span className={"i-ar"}>
                    دليل الحسابات
                  </span>
                </a>
                <a href={"/chart-of-accounts"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="journal entries journalentries القيود اليومية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/journal-entries"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Journal Entries
                  </span>
                  <span className={"i-ar"}>
                    القيود اليومية
                  </span>
                </a>
                <a href={"/journal-entries"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="expenses expenses المصروفات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/expenses"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Expenses
                  </span>
                  <span className={"i-ar"}>
                    المصروفات
                  </span>
                </a>
                <a href={"/expenses"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="tax management taxmanagement إدارة الضرائب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/tax-management"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Tax Management
                  </span>
                  <span className={"i-ar"}>
                    إدارة الضرائب
                  </span>
                </a>
                <a href={"/tax-management"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="bank reconciliation bankreconciliation التسوية البنكية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/bank-reconciliation"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Bank Reconciliation
                  </span>
                  <span className={"i-ar"}>
                    التسوية البنكية
                  </span>
                </a>
                <a href={"/bank-reconciliation"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="receipts receipts الإيصالات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/receipts"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Receipts
                  </span>
                  <span className={"i-ar"}>
                    الإيصالات
                  </span>
                </a>
                <a href={"/receipts"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="financial reports financialreports التقارير المالية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/financial-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Financial Reports
                  </span>
                  <span className={"i-ar"}>
                    التقارير المالية
                  </span>
                </a>
                <a href={"/financial-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="financial statements financialstatements القوائم المالية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/financial-statements"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Financial Statements
                  </span>
                  <span className={"i-ar"}>
                    القوائم المالية
                  </span>
                </a>
                <a href={"/financial-statements"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="BarChart3" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Reports & Analytics
                </span>
                <span className={"i-ar"}>
                  التقارير والتحليلات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                9
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="executive reports executivereports التقارير التنفيذية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/executive-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Executive Reports
                  </span>
                  <span className={"i-ar"}>
                    التقارير التنفيذية
                  </span>
                </a>
                <a href={"/executive-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="operational reports operationalreports التقارير التشغيلية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/operational-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Operational Reports
                  </span>
                  <span className={"i-ar"}>
                    التقارير التشغيلية
                  </span>
                </a>
                <a href={"/operational-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop reports workshopreports تقارير الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير الورشة
                  </span>
                </a>
                <a href={"/workshop-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="inventory reports inventoryreports تقارير المخزون" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/inventory-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Inventory Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير المخزون
                  </span>
                </a>
                <a href={"/inventory-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="sales reports salesreports تقارير المبيعات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/sales-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Sales Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير المبيعات
                  </span>
                </a>
                <a href={"/sales-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="insurance reports insurancereports تقارير التأمين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/insurance-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Insurance Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير التأمين
                  </span>
                </a>
                <a href={"/insurance-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="loan reports loanreports تقارير القروض" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/loan-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Loan Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير القروض
                  </span>
                </a>
                <a href={"/loan-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="custom reports customreports تقارير مخصصة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/custom-reports"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Custom Reports
                  </span>
                  <span className={"i-ar"}>
                    تقارير مخصصة
                  </span>
                </a>
                <a href={"/custom-reports"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="bi dashboard bidashboard لوحة ذكاء الأعمال" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/bidashboard"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    BI Dashboard
                  </span>
                  <span className={"i-ar"}>
                    لوحة ذكاء الأعمال
                  </span>
                </a>
                <a href={"/bidashboard"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Shield" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Administration
                </span>
                <span className={"i-ar"}>
                  الإدارة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                9
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="organizations organizations المؤسسات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/organizations"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Organizations
                  </span>
                  <span className={"i-ar"}>
                    المؤسسات
                  </span>
                </a>
                <a href={"/organizations"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="branches branches الفروع" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/branches"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Branches
                  </span>
                  <span className={"i-ar"}>
                    الفروع
                  </span>
                </a>
                <a href={"/branches"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="departments departments الأقسام" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/departments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Departments
                  </span>
                  <span className={"i-ar"}>
                    الأقسام
                  </span>
                </a>
                <a href={"/departments"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="users & teams usersteams المستخدمون والفرق" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/users-teams"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Users & Teams
                  </span>
                  <span className={"i-ar"}>
                    المستخدمون والفرق
                  </span>
                </a>
                <a href={"/users-teams"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="roles & permissions rolespermissions الأدوار والصلاحيات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/roles-permissions"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Roles & Permissions
                  </span>
                  <span className={"i-ar"}>
                    الأدوار والصلاحيات
                  </span>
                </a>
                <a href={"/roles-permissions"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="integrations integrations التكامل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/integrations"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Integrations
                  </span>
                  <span className={"i-ar"}>
                    التكامل
                  </span>
                </a>
                <a href={"/integrations"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="templates templates القوالب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/templates"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Templates
                  </span>
                  <span className={"i-ar"}>
                    القوالب
                  </span>
                </a>
                <a href={"/templates"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="automation rules automationrules قواعد الأتمتة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/automation-rules"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Automation Rules
                  </span>
                  <span className={"i-ar"}>
                    قواعد الأتمتة
                  </span>
                </a>
                <a href={"/automation-rules"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="audit log auditlog سجل التدقيق" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/audit-log"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Audit Log
                  </span>
                  <span className={"i-ar"}>
                    سجل التدقيق
                  </span>
                </a>
                <a href={"/audit-log"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Sparkles" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  AI Platform
                </span>
                <span className={"i-ar"}>
                  منصة الذكاء الاصطناعي
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                9
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="ai assistant aiassistant المساعد الذكي" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/aiassistant"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    AI Assistant
                  </span>
                  <span className={"i-ar"}>
                    المساعد الذكي
                  </span>
                </a>
                <a href={"/aiassistant"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="prompt library promptlibrary مكتبة الأوامر" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/prompt-library"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Prompt Library
                  </span>
                  <span className={"i-ar"}>
                    مكتبة الأوامر
                  </span>
                </a>
                <a href={"/prompt-library"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="knowledge base knowledgebase قاعدة المعرفة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/knowledge-base"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Knowledge Base
                  </span>
                  <span className={"i-ar"}>
                    قاعدة المعرفة
                  </span>
                </a>
                <a href={"/knowledge-base"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workflow builder workflowbuilder منشئ سير العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workflow-builder"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workflow Builder
                  </span>
                  <span className={"i-ar"}>
                    منشئ سير العمل
                  </span>
                </a>
                <a href={"/workflow-builder"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="agent dashboard agentdashboard لوحة الوكلاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/agent-dashboard"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Agent Dashboard
                  </span>
                  <span className={"i-ar"}>
                    لوحة الوكلاء
                  </span>
                </a>
                <a href={"/agent-dashboard"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="agent registry agentregistry سجل الوكلاء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/agent-registry"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Agent Registry
                  </span>
                  <span className={"i-ar"}>
                    سجل الوكلاء
                  </span>
                </a>
                <a href={"/agent-registry"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="conversation history conversationhistory سجل المحادثات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/conversation-history"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Conversation History
                  </span>
                  <span className={"i-ar"}>
                    سجل المحادثات
                  </span>
                </a>
                <a href={"/conversation-history"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="model settings modelsettings إعدادات الموديل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/model-settings"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Model Settings
                  </span>
                  <span className={"i-ar"}>
                    إعدادات الموديل
                  </span>
                </a>
                <a href={"/model-settings"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="ai analytics aianalytics تحليلات الذكاء الاصطناعي" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/aianalytics"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    AI Analytics
                  </span>
                  <span className={"i-ar"}>
                    تحليلات الذكاء الاصطناعي
                  </span>
                </a>
                <a href={"/aianalytics"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="ClipboardList" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Workshop Flow
                </span>
                <span className={"i-ar"}>
                  مسار الورشة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                6
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="workshop check-in workshopcheckin استقبال الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-check-in"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Check-In
                  </span>
                  <span className={"i-ar"}>
                    استقبال الورشة
                  </span>
                </a>
                <a href={"/workshop-check-in"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop inspection workshopinspection فحص الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-inspection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Inspection
                  </span>
                  <span className={"i-ar"}>
                    فحص الورشة
                  </span>
                </a>
                <a href={"/workshop-inspection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop estimate workshopestimate عرض سعر الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-estimate"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Estimate
                  </span>
                  <span className={"i-ar"}>
                    عرض سعر الورشة
                  </span>
                </a>
                <a href={"/workshop-estimate"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop qc workshopqc ضبط جودة الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-qc"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop QC
                  </span>
                  <span className={"i-ar"}>
                    ضبط جودة الورشة
                  </span>
                </a>
                <a href={"/workshop-qc"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop signature workshopsignature توقيع الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-signature"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Signature
                  </span>
                  <span className={"i-ar"}>
                    توقيع الورشة
                  </span>
                </a>
                <a href={"/workshop-signature"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workshop delivery workshopdelivery تسليم الورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workshop-delivery"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workshop Delivery
                  </span>
                  <span className={"i-ar"}>
                    تسليم الورشة
                  </span>
                </a>
                <a href={"/workshop-delivery"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="FileText" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Detail Views
                </span>
                <span className={"i-ar"}>
                  شاشات التفاصيل
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                11
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="job detail jobdetail تفاصيل العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/job-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Job Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل العمل
                  </span>
                </a>
                <a href={"/job-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="job card detail jobcarddetail تفاصيل بطاقة العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/job-card-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Job Card Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل بطاقة العمل
                  </span>
                </a>
                <a href={"/job-card-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="customer detail customerdetail تفاصيل العميل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل العميل
                  </span>
                </a>
                <a href={"/customer-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="vehicle detail vehicledetail تفاصيل المركبة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/vehicle-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Vehicle Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل المركبة
                  </span>
                </a>
                <a href={"/vehicle-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="invoice detail invoicedetail تفاصيل الفاتورة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/invoice-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Invoice Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل الفاتورة
                  </span>
                </a>
                <a href={"/invoice-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="create invoice invoicecreate إنشاء فاتورة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/invoice-create"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Create Invoice
                  </span>
                  <span className={"i-ar"}>
                    إنشاء فاتورة
                  </span>
                </a>
                <a href={"/invoice-create"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="invoice preview invoicepreview معاينة الفاتورة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/invoice-preview"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Invoice Preview
                  </span>
                  <span className={"i-ar"}>
                    معاينة الفاتورة
                  </span>
                </a>
                <a href={"/invoice-preview"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="estimate detail estimatedetail تفاصيل عرض السعر" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/estimate-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Estimate Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل عرض السعر
                  </span>
                </a>
                <a href={"/estimate-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="lead detail leaddetail تفاصيل العميل المحتمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/lead-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Lead Detail
                  </span>
                  <span className={"i-ar"}>
                    تفاصيل العميل المحتمل
                  </span>
                </a>
                <a href={"/lead-detail"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="fleet contract fleetcontract عقد الأسطول" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/fleet-contract"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Fleet Contract
                  </span>
                  <span className={"i-ar"}>
                    عقد الأسطول
                  </span>
                </a>
                <a href={"/fleet-contract"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="purchase order purchaseorder أمر شراء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/purchase-order"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Purchase Order
                  </span>
                  <span className={"i-ar"}>
                    أمر شراء
                  </span>
                </a>
                <a href={"/purchase-order"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="LogIn" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Auth & Onboarding
                </span>
                <span className={"i-ar"}>
                  الدخول والتهيئة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                21
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="splash splash شاشة البداية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/splash"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Splash
                  </span>
                  <span className={"i-ar"}>
                    شاشة البداية
                  </span>
                </a>
                <a href={"/splash"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="welcome welcome الترحيب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/welcome"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Welcome
                  </span>
                  <span className={"i-ar"}>
                    الترحيب
                  </span>
                </a>
                <a href={"/welcome"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="onboarding onboarding التهيئة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/onboarding"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Onboarding
                  </span>
                  <span className={"i-ar"}>
                    التهيئة
                  </span>
                </a>
                <a href={"/onboarding"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="language selection languageselection اختيار اللغة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/language-selection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Language Selection
                  </span>
                  <span className={"i-ar"}>
                    اختيار اللغة
                  </span>
                </a>
                <a href={"/language-selection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="region selection regionselection اختيار المنطقة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/region-selection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Region Selection
                  </span>
                  <span className={"i-ar"}>
                    اختيار المنطقة
                  </span>
                </a>
                <a href={"/region-selection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="login login تسجيل الدخول" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/login"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Login
                  </span>
                  <span className={"i-ar"}>
                    تسجيل الدخول
                  </span>
                </a>
                <a href={"/login"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="sso login ssologin الدخول الموحّد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ssologin"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    SSO Login
                  </span>
                  <span className={"i-ar"}>
                    الدخول الموحّد
                  </span>
                </a>
                <a href={"/ssologin"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="social login sociallogin الدخول عبر التواصل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/social-login"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Social Login
                  </span>
                  <span className={"i-ar"}>
                    الدخول عبر التواصل
                  </span>
                </a>
                <a href={"/social-login"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="register register إنشاء حساب" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/register"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Register
                  </span>
                  <span className={"i-ar"}>
                    إنشاء حساب
                  </span>
                </a>
                <a href={"/register"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="forgot password forgotpassword نسيت كلمة المرور" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/forgot-password"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Forgot Password
                  </span>
                  <span className={"i-ar"}>
                    نسيت كلمة المرور
                  </span>
                </a>
                <a href={"/forgot-password"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="reset password resetpassword إعادة تعيين كلمة المرور" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/reset-password"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Reset Password
                  </span>
                  <span className={"i-ar"}>
                    إعادة تعيين كلمة المرور
                  </span>
                </a>
                <a href={"/reset-password"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="otp verification otpverification التحقق برمز otp" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/otpverification"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    OTP Verification
                  </span>
                  <span className={"i-ar"}>
                    التحقق برمز OTP
                  </span>
                </a>
                <a href={"/otpverification"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="two-factor verification twofactorverification التحقق بخطوتين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/two-factor-verification"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Two-Factor Verification
                  </span>
                  <span className={"i-ar"}>
                    التحقق بخطوتين
                  </span>
                </a>
                <a href={"/two-factor-verification"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="biometric setup biometricsetup إعداد البصمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/biometric-setup"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Biometric Setup
                  </span>
                  <span className={"i-ar"}>
                    إعداد البصمة
                  </span>
                </a>
                <a href={"/biometric-setup"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="create pin createpin إنشاء رمز pin" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/create-pin"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Create PIN
                  </span>
                  <span className={"i-ar"}>
                    إنشاء رمز PIN
                  </span>
                </a>
                <a href={"/create-pin"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="invite acceptance inviteacceptance قبول الدعوة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/invite-acceptance"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Invite Acceptance
                  </span>
                  <span className={"i-ar"}>
                    قبول الدعوة
                  </span>
                </a>
                <a href={"/invite-acceptance"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="profile completion profilecompletion إكمال الملف" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/profile-completion"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Profile Completion
                  </span>
                  <span className={"i-ar"}>
                    إكمال الملف
                  </span>
                </a>
                <a href={"/profile-completion"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="role selection roleselection اختيار الدور" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/role-selection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Role Selection
                  </span>
                  <span className={"i-ar"}>
                    اختيار الدور
                  </span>
                </a>
                <a href={"/role-selection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="organization selection organizationselection اختيار المنظمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/organization-selection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Organization Selection
                  </span>
                  <span className={"i-ar"}>
                    اختيار المنظمة
                  </span>
                </a>
                <a href={"/organization-selection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="workspace selection workspaceselection اختيار مساحة العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/workspace-selection"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Workspace Selection
                  </span>
                  <span className={"i-ar"}>
                    اختيار مساحة العمل
                  </span>
                </a>
                <a href={"/workspace-selection"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="logout confirmation logoutconfirmation تأكيد الخروج" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/logout-confirmation"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Logout Confirmation
                  </span>
                  <span className={"i-ar"}>
                    تأكيد الخروج
                  </span>
                </a>
                <a href={"/logout-confirmation"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="AlertTriangle" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  System States
                </span>
                <span className={"i-ar"}>
                  حالات النظام
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                7
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="error 404 error404 خطأ 404" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/error404"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Error 404
                  </span>
                  <span className={"i-ar"}>
                    خطأ 404
                  </span>
                </a>
                <a href={"/error404"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="unauthorized unauthorized غير مصرح" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/unauthorized"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Unauthorized
                  </span>
                  <span className={"i-ar"}>
                    غير مصرح
                  </span>
                </a>
                <a href={"/unauthorized"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="session expired sessionexpired انتهت الجلسة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/session-expired"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Session Expired
                  </span>
                  <span className={"i-ar"}>
                    انتهت الجلسة
                  </span>
                </a>
                <a href={"/session-expired"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="account locked accountlocked الحساب مقفل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/account-locked"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Account Locked
                  </span>
                  <span className={"i-ar"}>
                    الحساب مقفل
                  </span>
                </a>
                <a href={"/account-locked"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="maintenance maintenance صيانة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/maintenance"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Maintenance
                  </span>
                  <span className={"i-ar"}>
                    صيانة
                  </span>
                </a>
                <a href={"/maintenance"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="privacy policy privacypolicy سياسة الخصوصية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/privacy-policy"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Privacy Policy
                  </span>
                  <span className={"i-ar"}>
                    سياسة الخصوصية
                  </span>
                </a>
                <a href={"/privacy-policy"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
              <div data-name="terms & conditions termsconditions الشروط والأحكام" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/terms-conditions"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Terms & Conditions
                  </span>
                  <span className={"i-ar"}>
                    الشروط والأحكام
                  </span>
                </a>
                <a href={"/terms-conditions"} title="Mobile" style={{ width: "26px", height: "26px", borderRadius: "6px", background: "rgba(10,94,215,.07)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0", textDecoration: "none" }}>
                  <Icon name="Smartphone" size="12" />
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Building2" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Portals
                </span>
                <span className={"i-ar"}>
                  البوابات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                10
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="technician portal technicianportal بوابة الفني" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/technician-portal"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Technician Portal
                  </span>
                  <span className={"i-ar"}>
                    بوابة الفني
                  </span>
                </a>
              </div>
              <div data-name="technician · job detail technicianportal.jobdetail الفني · تفاصيل العمل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/technician-portal/job-detail"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Technician · Job Detail
                  </span>
                  <span className={"i-ar"}>
                    الفني · تفاصيل العمل
                  </span>
                </a>
              </div>
              <div data-name="customer portal customerportal بوابة العميل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-portal"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer Portal
                  </span>
                  <span className={"i-ar"}>
                    بوابة العميل
                  </span>
                </a>
              </div>
              <div data-name="customer · booking customerportal.booking العميل · الحجز" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-portal/booking"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Customer · Booking
                  </span>
                  <span className={"i-ar"}>
                    العميل · الحجز
                  </span>
                </a>
              </div>
              <div data-name="kiosk check-in kioskcheckin كشك الاستقبال" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/kiosk-check-in"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Kiosk Check-In
                  </span>
                  <span className={"i-ar"}>
                    كشك الاستقبال
                  </span>
                </a>
              </div>
              <div data-name="super admin superadmin المشرف العام" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/super-admin"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Super Admin
                  </span>
                  <span className={"i-ar"}>
                    المشرف العام
                  </span>
                </a>
              </div>
              <div data-name="supplier portal supplierportal بوابة الموردين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/supplier-portal"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Supplier Portal
                  </span>
                  <span className={"i-ar"}>
                    بوابة الموردين
                  </span>
                </a>
              </div>
              <div data-name="supplier · orders supplierportal.orders المورد · الطلبات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/supplier-portal/orders"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Supplier · Orders
                  </span>
                  <span className={"i-ar"}>
                    المورد · الطلبات
                  </span>
                </a>
              </div>
              <div data-name="procurement portal procurementportal بوابة المشتريات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/procurement-portal"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Procurement Portal
                  </span>
                  <span className={"i-ar"}>
                    بوابة المشتريات
                  </span>
                </a>
              </div>
              <div data-name="procurement · requisitions procurementportal.requisitions المشتريات · طلبات الشراء" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/procurement-portal/requisitions"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Procurement · Requisitions
                  </span>
                  <span className={"i-ar"}>
                    المشتريات · طلبات الشراء
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Smartphone" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Customer Mobile App
                </span>
                <span className={"i-ar"}>
                  تطبيق العميل
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                13
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="appointments customerapp.appointments المواعيد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/appointments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Appointments
                  </span>
                  <span className={"i-ar"}>
                    المواعيد
                  </span>
                </a>
              </div>
              <div data-name="garage customerapp.garage ورشة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/garage"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Garage
                  </span>
                  <span className={"i-ar"}>
                    ورشة
                  </span>
                </a>
              </div>
              <div data-name="home customerapp.home الرئيسية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/home"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Home
                  </span>
                  <span className={"i-ar"}>
                    الرئيسية
                  </span>
                </a>
              </div>
              <div data-name="app · insurance customerapp.insurance التطبيق · التأمين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/insurance"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    App · Insurance
                  </span>
                  <span className={"i-ar"}>
                    التطبيق · التأمين
                  </span>
                </a>
              </div>
              <div data-name="app · loans customerapp.loans التطبيق · القروض" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/loans"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    App · Loans
                  </span>
                  <span className={"i-ar"}>
                    التطبيق · القروض
                  </span>
                </a>
              </div>
              <div data-name="app · marketplace customerapp.marketplace التطبيق · المتجر" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/marketplace"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    App · Marketplace
                  </span>
                  <span className={"i-ar"}>
                    التطبيق · المتجر
                  </span>
                </a>
              </div>
              <div data-name="notifications customerapp.notifications الإشعارات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/notifications"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Notifications
                  </span>
                  <span className={"i-ar"}>
                    الإشعارات
                  </span>
                </a>
              </div>
              <div data-name="orders customerapp.orders الأوامر" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/orders"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Orders
                  </span>
                  <span className={"i-ar"}>
                    الأوامر
                  </span>
                </a>
              </div>
              <div data-name="profile customerapp.profile الملف الشخصي" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/profile"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Profile
                  </span>
                  <span className={"i-ar"}>
                    الملف الشخصي
                  </span>
                </a>
              </div>
              <div data-name="app · service tracking customerapp.servicetracking التطبيق · تتبع الخدمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/service-tracking"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    App · Service Tracking
                  </span>
                  <span className={"i-ar"}>
                    التطبيق · تتبع الخدمة
                  </span>
                </a>
              </div>
              <div data-name="app · wallet customerapp.wallet التطبيق · المحفظة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/customer-app/wallet"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    App · Wallet
                  </span>
                  <span className={"i-ar"}>
                    التطبيق · المحفظة
                  </span>
                </a>
              </div>
              <div data-name="call center callcenter مركز الاتصال" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/call-center"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Call Center
                  </span>
                  <span className={"i-ar"}>
                    مركز الاتصال
                  </span>
                </a>
              </div>
              <div data-name="call center · logs callcenter.logs مركز الاتصال · السجلات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/call-center/logs"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Call Center · Logs
                  </span>
                  <span className={"i-ar"}>
                    مركز الاتصال · السجلات
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Globe" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Public Portal
                </span>
                <span className={"i-ar"}>
                  البوابة العامة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                10
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="about publicportal.about من نحن" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/about"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    About
                  </span>
                  <span className={"i-ar"}>
                    من نحن
                  </span>
                </a>
              </div>
              <div data-name="blog publicportal.blog المدونة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/blog"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Blog
                  </span>
                  <span className={"i-ar"}>
                    المدونة
                  </span>
                </a>
              </div>
              <div data-name="contact publicportal.contact اتصال" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/contact"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Contact
                  </span>
                  <span className={"i-ar"}>
                    اتصال
                  </span>
                </a>
              </div>
              <div data-name="faq publicportal.faq الأسئلة الشائعة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/faq"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    FAQ
                  </span>
                  <span className={"i-ar"}>
                    الأسئلة الشائعة
                  </span>
                </a>
              </div>
              <div data-name="insurance publicportal.insurance التأمين" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/insurance"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Insurance
                  </span>
                  <span className={"i-ar"}>
                    التأمين
                  </span>
                </a>
              </div>
              <div data-name="landing page publicportal.landing الصفحة الرئيسية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/landing"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Landing Page
                  </span>
                  <span className={"i-ar"}>
                    الصفحة الرئيسية
                  </span>
                </a>
              </div>
              <div data-name="loans publicportal.loans القروض" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/loans"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Loans
                  </span>
                  <span className={"i-ar"}>
                    القروض
                  </span>
                </a>
              </div>
              <div data-name="marketplace publicportal.marketplace المتجر" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/marketplace"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Marketplace
                  </span>
                  <span className={"i-ar"}>
                    المتجر
                  </span>
                </a>
              </div>
              <div data-name="services publicportal.services الخدمات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/services"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Services
                  </span>
                  <span className={"i-ar"}>
                    الخدمات
                  </span>
                </a>
              </div>
              <div data-name="support publicportal.support الدعم" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/public-portal/support"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Support
                  </span>
                  <span className={"i-ar"}>
                    الدعم
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Boxes" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  UI Components
                </span>
                <span className={"i-ar"}>
                  مكونات الواجهة
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                20
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="activity feed ui.activityfeed سجل النشاط" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/activity-feed"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Activity Feed
                  </span>
                  <span className={"i-ar"}>
                    سجل النشاط
                  </span>
                </a>
              </div>
              <div data-name="advanced filters ui.advancedfilters مرشحات متقدمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/advanced-filters"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Advanced Filters
                  </span>
                  <span className={"i-ar"}>
                    مرشحات متقدمة
                  </span>
                </a>
              </div>
              <div data-name="attachments ui.attachments المرفقات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/attachments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Attachments
                  </span>
                  <span className={"i-ar"}>
                    المرفقات
                  </span>
                </a>
              </div>
              <div data-name="calendar view ui.calendarview عرض التقويم" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/calendar-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Calendar View
                  </span>
                  <span className={"i-ar"}>
                    عرض التقويم
                  </span>
                </a>
              </div>
              <div data-name="card view ui.cardview عرض البطاقات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/card-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Card View
                  </span>
                  <span className={"i-ar"}>
                    عرض البطاقات
                  </span>
                </a>
              </div>
              <div data-name="charts ui.charts الرسوم البيانية" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/charts"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Charts
                  </span>
                  <span className={"i-ar"}>
                    الرسوم البيانية
                  </span>
                </a>
              </div>
              <div data-name="comments ui.comments التعليقات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/comments"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Comments
                  </span>
                  <span className={"i-ar"}>
                    التعليقات
                  </span>
                </a>
              </div>
              <div data-name="export center ui.exportcenter مركز التصدير" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/export-center"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Export Center
                  </span>
                  <span className={"i-ar"}>
                    مركز التصدير
                  </span>
                </a>
              </div>
              <div data-name="import center ui.importcenter مركز الاستيراد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/import-center"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Import Center
                  </span>
                  <span className={"i-ar"}>
                    مركز الاستيراد
                  </span>
                </a>
              </div>
              <div data-name="kanban view ui.kanbanview عرض كانبان" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/kanban-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Kanban View
                  </span>
                  <span className={"i-ar"}>
                    عرض كانبان
                  </span>
                </a>
              </div>
              <div data-name="list view ui.listview عرض القائمة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/list-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    List View
                  </span>
                  <span className={"i-ar"}>
                    عرض القائمة
                  </span>
                </a>
              </div>
              <div data-name="map view ui.mapview عرض الخريطة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/map-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Map View
                  </span>
                  <span className={"i-ar"}>
                    عرض الخريطة
                  </span>
                </a>
              </div>
              <div data-name="media gallery ui.mediagallery معرض الوسائط" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/media-gallery"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Media Gallery
                  </span>
                  <span className={"i-ar"}>
                    معرض الوسائط
                  </span>
                </a>
              </div>
              <div data-name="messages ui.messages الرسائل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/messages"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Messages
                  </span>
                  <span className={"i-ar"}>
                    الرسائل
                  </span>
                </a>
              </div>
              <div data-name="table view ui.tableview عرض الجدول" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/table-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Table View
                  </span>
                  <span className={"i-ar"}>
                    عرض الجدول
                  </span>
                </a>
              </div>
              <div data-name="timeline view ui.timelineview العرض الزمني" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/timeline-view"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Timeline View
                  </span>
                  <span className={"i-ar"}>
                    العرض الزمني
                  </span>
                </a>
              </div>
              <div data-name="empty states ui.emptystates الحالات الفارغة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/empty-states"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Empty States
                  </span>
                  <span className={"i-ar"}>
                    الحالات الفارغة
                  </span>
                </a>
              </div>
              <div data-name="loading states ui.loadingstates حالات التحميل" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/loading-states"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Loading States
                  </span>
                  <span className={"i-ar"}>
                    حالات التحميل
                  </span>
                </a>
              </div>
              <div data-name="form validation ui.formvalidation التحقق من النماذج" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/form-validation"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Form Validation
                  </span>
                  <span className={"i-ar"}>
                    التحقق من النماذج
                  </span>
                </a>
              </div>
              <div data-name="flow spec flowspec مواصفات المسارات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/flow-spec"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Flow Spec
                  </span>
                  <span className={"i-ar"}>
                    مواصفات المسارات
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="MessageSquare" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Modals & Dialogs
                </span>
                <span className={"i-ar"}>
                  النوافذ والحوارات
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                6
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="modals · actions ui.modals.actions النوافذ · الإجراءات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/actions"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · Actions
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · الإجراءات
                  </span>
                </a>
              </div>
              <div data-name="modals · crud ui.modals.crud النوافذ · إدارة السجلات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/crud"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · CRUD
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · إدارة السجلات
                  </span>
                </a>
              </div>
              <div data-name="modals · capture ui.modals.capture النوافذ · الالتقاط" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/capture"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · Capture
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · الالتقاط
                  </span>
                </a>
              </div>
              <div data-name="modals · data ui.modals.data النوافذ · البيانات" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/data"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · Data
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · البيانات
                  </span>
                </a>
              </div>
              <div data-name="modals · lifecycle ui.modals.lifecycle النوافذ · دورة الحياة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/lifecycle"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · Lifecycle
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · دورة الحياة
                  </span>
                </a>
              </div>
              <div data-name="modals · status ui.modals.status النوافذ · الحالة" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/ui/modals/status"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Modals · Status
                  </span>
                  <span className={"i-ar"}>
                    النوافذ · الحالة
                  </span>
                </a>
              </div>
            </div>
          </section>
          <section className={"grp"} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ padding: "7px", borderRadius: "9px", background: "rgba(10,94,215,.09)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="Tablet" size="15" />
              </span>
              <h2 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                <span className={"i-en"}>
                  Native Frames
                </span>
                <span className={"i-ar"}>
                  الإطارات الأصلية
                </span>
              </h2>
              <span style={{ fontSize: "11px", fontWeight: "600", padding: "2px 9px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                2
              </span>
            </div>
            <div className={"cards"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(215px,1fr))", gap: "10px" }}>
              <div data-name="native ios native.ios نظام ios" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/native/i-os"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Native iOS
                  </span>
                  <span className={"i-ar"}>
                    نظام iOS
                  </span>
                </a>
              </div>
              <div data-name="native android native.android نظام أندرويد" className={"scard"} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "12px 13px", borderRadius: "11px", border: "1px solid var(--border-default)", background: "var(--surface-card)", transition: "all .15s ease" }}>
                <a href={"/native/android"} style={{ flex: "1", minWidth: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" }}>
                  <span className={"i-en"}>
                    Native Android
                  </span>
                  <span className={"i-ar"}>
                    نظام أندرويد
                  </span>
                </a>
              </div>
            </div>
          </section>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(Index);
