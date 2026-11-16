/**
 * UIModalsData — GENERATED from project/UI.Modals.Data.dc.html by tools/dc2tsx.mjs.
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

class UIModalsData extends DCLogic<Props, any> {
state={dark:null,cols:null,scopes:null,match:null,fmt:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const cRaw=[["Job Card",true],["Customer",true],["Vehicle",true],["Technician",true],["Status",true],["Created",false],["Total",true]];
const cFlags=this.state.cols??{};
const columns=cRaw.map((c,i)=>{const on=cFlags[i]!==undefined?cFlags[i]:c[1];return{label:c[0],swStyle:"width:38px;height:21px;border-radius:9999px;border:none;cursor:pointer;position:relative;flex-shrink:0;transition:background .2s;background:"+(on?"#0A5ED7":"#CBD5E1"),knobStyle:"position:absolute;top:2px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:inset-inline-start .2s;inset-inline-start:"+(on?"19px":"2px"),toggle:()=>{const cur=this.state.cols??{};const prev=cur[i]!==undefined?cur[i]:c[1];this.setState({cols:{...cur,[i]:!prev}});}};});
const sorts=[{order:"1st",field:"Created Date",dir:"DESC",dirIcon:"ArrowDown"},{order:"2nd",field:"Total",dir:"ASC",dirIcon:"ArrowUp"}];
const scPicked=this.state.scopes??{0:true,1:true,2:false,3:true,4:false};
const scStyle=on=>"height:28px;padding:0 11px;border-radius:7px;cursor:pointer;font-family:var(--font-action);font-size:11px;font-weight:500;"+(on?"background:rgba(10,94,215,.1);color:var(--salis-blue);border:1px solid rgba(10,94,215,.35)":"background:var(--surface-inset);color:var(--text-muted);border:1px solid var(--border-default)");
const scopes=["Job Cards","Customers","Invoices","Vehicles","Parts"].map((s,i)=>{const on=scPicked[i]!==false;return{label:s,style:scStyle(on),toggle:()=>{const cur=this.state.scopes??{0:true,1:true,2:false,3:true,4:false};this.setState({scopes:{...cur,[i]:cur[i]===false}});}};});
const match=this.state.match??"all";
const mtStyle=a=>"height:28px;padding:0 12px;border:none;cursor:pointer;font-family:var(--font-action);font-size:11px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff":"background:var(--surface-card);color:var(--text-body)");
const matchTabs=[["all","ALL"],["any","ANY"]].map(m=>({label:m[1],click:()=>this.setState({match:m[0]}),style:mtStyle(match===m[0])}));
const filterRows=[{field:"Status",op:"equals",value:"In Progress"},{field:"Branch",op:"is",value:"Riyadh Main"},{field:"Total",op:">=",value:"1000"}];
const fmt=this.state.fmt??"csv";
const fStyle=a=>"flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:rgba(10,94,215,.06);color:var(--salis-blue);border:1.5px solid var(--salis-blue)":"background:var(--surface-inset);color:var(--text-body);border:1.5px solid var(--border-default)");
const formats=[["csv","CSV","FileText"],["xlsx","Excel","FileSpreadsheet"],["pdf","PDF","FileType"]].map(f=>({label:f[1],icon:f[2],style:fStyle(fmt===f[0]),click:()=>this.setState({fmt:f[0]})}));
const scopeRadios=[{label:"All records (42)",checked:true},{label:"Current filter (18)",checked:false},{label:"Selected only (5)",checked:false}];
const mappings=[{source:"full_name",target:"Customer Name"},{source:"mobile",target:"Phone"},{source:"email_addr",target:"Email"},{source:"plate_no",target:"Vehicle Plate"}];
const extra={columns,sorts,scopes,matchTabs,filterRows,formats,scopeRadios,mappings,t:{title:"Data Modals"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Modals - Data" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <img src={"/assets/salis-logo.png"} alt="SALIS AUTO" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
            <span style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
              SALIS AUTO
            </span>
          </div>
          <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
            ·
          </span>
          <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-body)" }}>
            {V.t?.title}
          </span>
          <div style={{ flex: "1" }} />
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "24px", alignItems: "start" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "#0A5ED7", display: "flex" }}>
                  <Icon name="Columns3" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Column Selector
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: "4px" }}>
                {list(V.columns).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={{ display: "flex", alignItems: "center", gap: "10px", padding: "9px 10px", borderRadius: "8px", cursor: "pointer", transition: "background .15s" }}>
                      <Icon name="GripVertical" size="14" style={{ color: "var(--text-faint)", flexShrink: "0", cursor: "grab" }} />
                      <span style={{ flex: "1", fontSize: "13px", color: "var(--text-heading)" }}>
                        {c?.label}
                      </span>
                      <button onClick={c?.toggle} style={css(c?.swStyle)}>
                        <span style={css(c?.knobStyle)} />
                      </button>
                    </div>
                  </React.Fragment>
                ))}
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Reset
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Apply
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="ArrowUpDown" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Sort Options
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                {list(V.sorts).map((s: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                      <span style={{ fontSize: "11px", fontWeight: "600", color: "var(--text-muted)", width: "36px", flexShrink: "0" }}>
                        {s?.order}
                      </span>
                      <select style={{ flex: "1", height: "32px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 8px", fontSize: "12px", color: "var(--text-primary)", outline: "none" }}>
                        <option>
                          {s?.field}
                        </option>
                      </select>
                      <button style={{ height: "32px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--salis-blue)", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Icon name={s?.dirIcon} size="12" />
                        {s?.dir}
                      </button>
                      <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(249,115,22,.08)", color: "var(--salis-orange)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                        <Icon name="X" size="13" />
                      </button>
                    </div>
                  </React.Fragment>
                ))}
                <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "34px", border: "1px dashed var(--border-default)", borderRadius: "8px", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--salis-blue)" }}>
                  <Icon name="Plus" size="13" />
                  Add sort level
                </button>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Clear
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Apply Sort
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,31,59,.08)", color: "#0B1F3B", display: "flex" }}>
                  <Icon name="SearchCode" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Advanced Search
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Keywords
                  </label>
                  <input placeholder="Search across all records..." style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      From
                    </label>
                    <input defaultValue="2026-07-01" style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-primary)", outline: "none" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                      To
                    </label>
                    <input defaultValue="2026-07-24" style={{ height: "40px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-primary)", outline: "none" }} />
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Search in
                  </label>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {list(V.scopes).map((sc: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={sc?.toggle} style={css(sc?.style)}>
                          {sc?.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Reset
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Search
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(249,115,22,.08)", color: "#F97316", display: "flex" }}>
                  <Icon name="SlidersHorizontal" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Filter Builder
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    Match
                  </span>
                  <div style={{ display: "flex", border: "1px solid var(--border-default)", borderRadius: "8px", overflow: "hidden" }}>
                    {list(V.matchTabs).map((mt: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={mt?.click} style={css(mt?.style)}>
                          {mt?.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                    of the following
                  </span>
                </div>
                {list(V.filterRows).map((fr: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "9px 10px", background: "var(--surface-inset)", borderRadius: "9px", border: "1px solid var(--border-default)" }}>
                      <select style={{ width: "92px", height: "30px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 6px", fontSize: "11px", color: "var(--text-primary)", outline: "none" }}>
                        <option>
                          {fr?.field}
                        </option>
                      </select>
                      <select style={{ width: "84px", height: "30px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 6px", fontSize: "11px", color: "var(--text-primary)", outline: "none" }}>
                        <option>
                          {fr?.op}
                        </option>
                      </select>
                      <input defaultValue={fr?.value ?? ""} style={{ flex: "1", minWidth: "0", height: "30px", borderRadius: "6px", border: "1px solid var(--border-default)", background: "var(--surface-card)", padding: "0 8px", fontSize: "11px", color: "var(--text-primary)", outline: "none" }} />
                      <button style={{ width: "26px", height: "26px", border: "none", borderRadius: "6px", background: "rgba(249,115,22,.08)", color: "var(--salis-orange)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                        <Icon name="X" size="12" />
                      </button>
                    </div>
                  </React.Fragment>
                ))}
                <button style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", height: "32px", border: "1px dashed var(--border-default)", borderRadius: "8px", background: "none", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--salis-blue)" }}>
                  <Icon name="Plus" size="13" />
                  Add condition
                </button>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Reset
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Apply Filters
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "#0A5ED7", display: "flex" }}>
                  <Icon name="Download" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Export Records
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Format
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {list(V.formats).map((f: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={f?.click} style={css(f?.style)}>
                          <Icon name={f?.icon} size="14" />
                          {f?.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Scope
                  </label>
                  {list(V.scopeRadios).map((sr: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <label style={{ display: "flex", alignItems: "center", gap: "9px", cursor: "pointer" }}>
                        <input type="radio" name="scope" defaultChecked={sr?.checked ?? false} style={{ accentColor: "#0A5ED7", width: "15px", height: "15px" }} />
                        <span style={{ fontSize: "13px", color: "var(--text-body)" }}>
                          {sr?.label}
                        </span>
                      </label>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ padding: "10px 12px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Icon name="Info" size="13" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                  <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                    42 records · approx. 1.2 MB
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Export
                </button>
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "18px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ padding: "6px", borderRadius: "8px", background: "rgba(11,179,255,.08)", color: "#0BB3FF", display: "flex" }}>
                  <Icon name="Upload" size="16" />
                </span>
                <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                  Import Records
                </h3>
                <span style={{ flex: "1" }} />
                <button style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="X" size="16" />
                </button>
              </div>
              <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "11px 12px", borderRadius: "10px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ padding: "7px", borderRadius: "8px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                    <Icon name="FileSpreadsheet" size="15" />
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                      customers_july.csv
                    </p>
                    <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                      248 rows · 84 KB
                    </p>
                  </div>
                  <Icon name="CheckCircle" size="16" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    Column mapping
                  </label>
                  {list(V.mappings).map((mp: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "7px 10px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                        <span style={{ flex: "1", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                          {mp?.source}
                        </span>
                        <Icon name="ArrowRight" size="12" style={{ color: "var(--text-faint)", flexShrink: "0" }} />
                        <span style={{ flex: "1", fontSize: "12px", fontWeight: "500", color: "var(--text-heading)" }}>
                          {mp?.target}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
                <div style={{ padding: "10px 12px", borderRadius: "8px", background: "rgba(249,115,22,.06)", border: "1px solid rgba(249,115,22,.2)", display: "flex", gap: "8px" }}>
                  <Icon name="AlertTriangle" size="13" style={{ color: "#F97316", flexShrink: "0" }} />
                  <span style={{ fontSize: "11px", color: "#F97316" }}>
                    6 rows have duplicate phone numbers and will be skipped.
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 20px", borderTop: "1px solid var(--border-default)", display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button style={{ height: "38px", padding: "0 16px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", color: "var(--text-body)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "500" }}>
                  Cancel
                </button>
                <button style={{ height: "38px", padding: "0 16px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600", boxShadow: "0 4px 12px rgba(10,94,215,.2)" }}>
                  Import 242 Rows
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIModalsData);
