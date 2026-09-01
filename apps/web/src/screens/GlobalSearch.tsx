/**
 * GlobalSearch — GENERATED from project/GlobalSearch.dc.html by tools/dc2tsx.mjs.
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

class GlobalSearch extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},query:"Ahmed"};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const q=this.state.query.trim().toLowerCase();
    const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:600;background:"+bg+";color:"+fg;
    const allResults=[
      {group:t("Customers"),icon:"User",title:"Ahmed Al-Rashid",subtitle:rtl?"عميل · +966 55 210 4471":"Customer · +966 55 210 4471",href:"/customer-detail",badge:t("Loyal"),badgeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",search:"ahmed al-rashid customer"},
      {group:t("Job Cards"),icon:"ClipboardList",title:"JC-A3F8B2C1",subtitle:"Ahmed Al-Rashid · Toyota Camry 2022 · "+t("In Progress"),href:"/job-card-detail",badge:t("In Progress"),badgeStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),iconBg:"background:rgba(11,179,255,.08);color:#0BB3FF",search:"ahmed jc-a3f8b2c1 camry"},
      {group:t("Vehicles"),icon:"Car",title:"Toyota Camry 2022",subtitle:"RUH 4821 · Ahmed Al-Rashid · 42,195 km",href:"/vehicle-detail",badge:t("In Service"),badgeStyle:pill("rgba(11,179,255,.1)","#0BB3FF"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",search:"ahmed toyota camry ruh 4821"},
      {group:t("Invoices"),icon:"Receipt",title:"INV-2026-0143",subtitle:"Ahmed Al-Rashid · SAR 2,116 · Jul 22",href:"/invoice-preview",badge:t("Pending"),badgeStyle:pill("rgba(249,115,22,.1)","#F97316"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",search:"ahmed inv-2026-0143 invoice"},
      {group:t("Customers"),icon:"User",title:"Sara Al-Mutairi",subtitle:rtl?"عميلة · +966 55 891 3344":"Customer · +966 55 891 3344",href:"/customer-detail",badge:t("New"),badgeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(10,94,215,.08);color:var(--salis-blue)",search:"sara al-mutairi"},
      {group:t("Job Cards"),icon:"ClipboardList",title:"JC-E5D7A3B5",subtitle:"Sara Al-Mutairi · Ford Explorer 2022",href:"/job-card-detail",badge:t("Check-In"),badgeStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),iconBg:"background:rgba(11,179,255,.08);color:#0BB3FF",search:"sara ford jc-e5d7a3b5"}
    ];
    const filtered=q?allResults.filter(r=>r.search.includes(q)):allResults.slice(0,4);
    const groups={};filtered.forEach(r=>{if(!groups[r.group])groups[r.group]=[];groups[r.group].push(r);});
    const resultGroups=Object.keys(groups).map(g=>({label:g,items:groups[g]}));
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",query:this.state.query,setQuery:e=>this.setState({query:e.target.value}),
      hasResults:filtered.length>0,noResults:filtered.length===0,resultGroups,
      t:{placeholder:rtl?"ابحث عن عملاء، مركبات، فواتير...":"Search customers, vehicles, invoices...",noResults:rtl?"لا توجد نتائج":"No results found",
        navigate:rtl?"تنقل":"Navigate",open:rtl?"فتح":"Open",poweredBy:"⌘K"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Global-Search" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 16px 24px", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ width: "100%", maxWidth: "640px", animation: "fadeIn .2s ease", display: "flex", flexDirection: "column", gap: "0", background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "16px", boxShadow: "0 24px 48px rgba(0,0,0,.3)", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "16px 20px", borderBottom: "1px solid var(--border-default)" }}>
            <Icon name="Search" size="20" style={{ color: "var(--text-muted)", flexShrink: "0" }} />
            <input value={V.query ?? ""} onChange={V.setQuery} autoFocus placeholder={V.t?.placeholder} style={{ flex: "1", height: "32px", border: "none", background: "none", fontSize: "16px", color: "var(--text-primary)", outline: "none", fontFamily: "var(--font-ui)" }} />
            <kbd style={{ padding: "3px 8px", borderRadius: "4px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
              ESC
            </kbd>
          </div>
          <div style={{ maxHeight: "480px", overflowY: "auto" }}>
            {" "}
            {V.hasResults ? (
              <>
                {list(V.resultGroups).map((rg: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "8px 20px 4px" }}>
                      <span style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-muted)" }}>
                        {rg?.label}
                      </span>
                    </div>
                    {list(rg?.items).map((ri: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <a href={ri?.href} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 20px", textDecoration: "none", transition: "background .1s ease" }}>
                          <span style={css(`padding:6px;border-radius:8px;display:flex;flex-shrink:0;${ri?.iconBg ?? ""}`)}>
                            <Icon name={ri?.icon} size="14" />
                          </span>
                          <div style={{ flex: "1", minWidth: "0" }}>
                            <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                              {ri?.title}
                            </p>
                            <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {ri?.subtitle}
                            </p>
                          </div>
                          <span style={css(ri?.badgeStyle)}>
                            {ri?.badge}
                          </span>
                        </a>
                      </React.Fragment>
                    ))}
                  </React.Fragment>
                ))}
              </>
            ) : null}
            {" "}
            {V.noResults ? (
              <>
                <div style={{ padding: "40px 20px", textAlign: "center" }}>
                  <Icon name="SearchX" size="32" style={{ color: "var(--text-muted)", marginBottom: "8px" }} />
                  <p style={{ margin: "0", fontSize: "14px", color: "var(--text-muted)" }}>
                    {V.t?.noResults}
                  </p>
                </div>
              </>
            ) : null}
            {" "}
          </div>
          <div style={{ padding: "10px 20px", borderTop: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "var(--text-faint)" }}>
              <kbd style={{ padding: "1px 5px", borderRadius: "3px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", fontFamily: "var(--font-mono)", fontSize: "10px" }}>
                ↑↓
              </kbd>
              {V.t?.navigate}
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "var(--text-faint)" }}>
              <kbd style={{ padding: "1px 5px", borderRadius: "3px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", fontFamily: "var(--font-mono)", fontSize: "10px" }}>
                ↵
              </kbd>
              {V.t?.open}
            </span>
            <span style={{ flex: "1" }} />
            <span style={{ fontSize: "11px", color: "var(--text-faint)" }}>
              {V.t?.poweredBy}
            </span>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(GlobalSearch);
