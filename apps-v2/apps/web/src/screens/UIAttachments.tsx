/**
 * UIAttachments — GENERATED from project/UI.Attachments.dc.html by tools/dc2tsx.mjs.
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

class UIAttachments extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const files=[
 {name:"Pre-repair inspection.pdf",size:"1.4 MB",uploaded:"Jul 21",by:"Yousef Al-Otaibi",icon:"FileText",iconStyle:ic("rgba(10,94,215,.08)","#0A5ED7")},
 {name:"Damage photo — front bumper.jpg",size:"3.2 MB",uploaded:"Jul 21",by:"Yousef Al-Otaibi",icon:"Image",iconStyle:ic("rgba(11,179,255,.08)","#0BB3FF")},
 {name:"Customer approval signature.png",size:"148 KB",uploaded:"Jul 21",by:"Fatima Al-Zahrani",icon:"PenTool",iconStyle:ic("rgba(249,115,22,.08)","#F97316")},
 {name:"Parts invoice — AutoParts KSA.pdf",size:"620 KB",uploaded:"Jul 22",by:"Nasser Al-Dosari",icon:"Receipt",iconStyle:ic("rgba(11,31,59,.08)","#0B1F3B")},
 {name:"Diagnostic scan export.csv",size:"84 KB",uploaded:"Jul 22",by:"Faisal Al-Harbi",icon:"Table",iconStyle:ic("rgba(100,116,139,.08)","#64748B")}
];
const extra={files,count:String(files.length),totalSize:"5.5 MB",t:{title:"Attachments",drop:"Drop files here or click to upload",formats:"PDF, JPG, PNG, CSV · max 10MB per file",files:"Attached Files"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Attachments" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "720px", display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className={cx(undefined, pseudo("hover", "border-color:var(--salis-blue);background:rgba(10,94,215,.02)"))} style={{ border: "2px dashed var(--border-default)", borderRadius: "14px", padding: "26px", textAlign: "center", cursor: "pointer", background: "var(--surface-card)", transition: "all .15s" }}>
              <span style={{ padding: "12px", borderRadius: "50%", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "inline-flex", marginBottom: "10px" }}>
                <Icon name="Paperclip" size="24" />
              </span>
              <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                {V.t?.drop}
              </p>
              <p style={{ margin: "4px 0 0", fontSize: "12px", color: "var(--text-muted)" }}>
                {V.t?.formats}
              </p>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}>
              <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.files}
                </h3>
                <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                  {V.count}
                </span>
                <span style={{ flex: "1" }} />
                <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  {V.totalSize}
                </span>
              </div>
              {list(V.files).map((f: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.03)"))} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 20px", borderBottom: "1px solid var(--border-default)", transition: "background .15s" }}>
                    <span style={css(f?.iconStyle)}>
                      <Icon name={f?.icon} size="16" />
                    </span>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {f?.name}
                      </p>
                      <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                        {f?.size}
                        {" · "}
                        {f?.uploaded}
                        {" · "}
                        {f?.by}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexShrink: "0" }}>
                      <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.12)"))} style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="Eye" size="13" />
                      </button>
                      <button className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.12)"))} style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(10,94,215,.06)", color: "var(--salis-blue)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="Download" size="13" />
                      </button>
                      <button className={cx(undefined, pseudo("hover", "background:rgba(249,115,22,.12)"))} style={{ width: "28px", height: "28px", border: "none", borderRadius: "6px", background: "rgba(249,115,22,.06)", color: "var(--salis-orange)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Icon name="Trash2" size="13" />
                      </button>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIAttachments);
