/**
 * UITableView — GENERATED from project/UI.TableView.dc.html by tools/dc2tsx.mjs.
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

class UITableView extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const hStyle=(end)=>"height:42px;padding:0 20px;text-align:"+(end?"end":"start")+";font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const colRaw=["Job Card","Customer","Vehicle","Technician","Status","Total"];
const cols=colRaw.map((c,i)=>({label:c,style:hStyle(i===colRaw.length-1)}));
const cStyle=(i,n)=>"padding:12px 20px;border-bottom:1px solid var(--border-default);"+(i===0?"font-family:var(--font-mono);font-size:12px;color:var(--salis-blue)":i===n-1?"text-align:end;font-family:var(--font-mono);font-size:13px;font-weight:600":"");
const rowRaw=[
 ["JC-A3F8B2C1","Ahmed Al-Rashid","Toyota Camry 2022","Yousef Al-Otaibi","In Progress","SAR 1,840"],
 ["JC-B7D1E4A9","Layla Al-Sulaiman","Nissan Patrol 2021","Bandar Al-Qahtani","QC","SAR 940"],
 ["JC-C2F9A013","Mohammed Hassan","Lexus ES 350","Faisal Al-Harbi","Waiting Parts","SAR 620"],
 ["JC-D5A8C731","Sara Al-Mutairi","Hyundai Sonata 2023","Nasser Al-Dosari","In Progress","SAR 1,310"],
 ["JC-E1B4F620","Gulf Transport Co.","Ford Explorer 2022","Yousef Al-Otaibi","In Progress","SAR 4,180"],
 ["JC-F8C2D145","Noura Al-Saud","Kia Sportage 2021","Nasser Al-Dosari","Ready","SAR 780"]
];
const rows=rowRaw.map(r=>({cells:r.map((v,i)=>({v,style:cStyle(i,r.length)}))}));
const pStyle=a=>"width:30px;height:30px;border-radius:8px;cursor:pointer;font-family:var(--font-mono);font-size:12px;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const pages=[1,2,3,4].map(n=>({n:String(n),style:pStyle(n===1)}));
const extra={cols,rows,pages,t:{title:"Table View",search:"Search records...",columns:"Columns",sort:"Sort",showing:"Showing 1–6 of 42"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Table View" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
        <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp .3s ease" }}>
          <h2 style={{ margin: "0", fontSize: "24px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
            {V.t?.title}
          </h2>
          <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <Icon name="Search" size="14" style={{ position: "absolute", insetInlineStart: "10px", color: "var(--text-muted)" }} />
                <input placeholder={V.t?.search} style={{ width: "240px", height: "34px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", paddingInlineStart: "30px", fontSize: "12px", color: "var(--text-primary)", outline: "none" }} />
              </span>
              <span style={{ flex: "1" }} />
              <button style={{ display: "flex", alignItems: "center", gap: "6px", height: "34px", padding: "0 12px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)" }}>
                <Icon name="Columns3" size="13" />
                {V.t?.columns}
              </button>
              <button style={{ display: "flex", alignItems: "center", gap: "6px", height: "34px", padding: "0 12px", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--surface-card)", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", color: "var(--text-body)" }}>
                <Icon name="ArrowUpDown" size="13" />
                {V.t?.sort}
              </button>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-ui)", fontSize: "14px", color: "var(--text-primary)" }}>
              <thead>
                <tr>
                  <th style={{ width: "44px", padding: "0 0 0 20px", height: "42px", borderBottom: "1px solid var(--border-default)" }}>
                    <input type="checkbox" style={{ accentColor: "#0A5ED7", width: "15px", height: "15px" }} />
                  </th>
                  {list(V.cols).map((c: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <th style={css(c?.style)}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", cursor: "pointer" }}>
                          {c?.label}
                          <Icon name="ChevronsUpDown" size="11" style={{ opacity: ".5" }} />
                        </span>
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list(V.rows).map((r: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <tr className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ transition: "background .15s" }}>
                      <td style={{ padding: "0 0 0 20px", borderBottom: "1px solid var(--border-default)" }}>
                        <input type="checkbox" style={{ accentColor: "#0A5ED7", width: "15px", height: "15px" }} />
                      </td>
                      {list(r?.cells).map((cell: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <td style={css(cell?.style)}>
                            {cell?.v}
                          </td>
                        </React.Fragment>
                      ))}
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
            <div style={{ padding: "12px 20px", display: "flex", alignItems: "center", borderTop: "1px solid var(--border-default)" }}>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.showing}
              </span>
              <span style={{ flex: "1" }} />
              <div style={{ display: "flex", gap: "4px" }}>
                {list(V.pages).map((pg: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button style={css(pg?.style)}>
                      {pg?.n}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UITableView);
