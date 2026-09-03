/**
 * UIMediaGallery — GENERATED from project/UI.MediaGallery.dc.html by tools/dc2tsx.mjs.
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

class UIMediaGallery extends DCLogic<Props, any> {
state={dark:null,filter:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const filter=this.state.filter??"all";
const tabStyle=a=>"height:32px;padding:0 14px;border-radius:8px;cursor:pointer;font-family:var(--font-action);font-size:12px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const tabs=[["all","All"],["photo","Photos"],["video","Videos"],["doc","Documents"]].map(f=>({label:f[1],click:()=>this.setState({filter:f[0]}),style:tabStyle(filter===f[0])}));
const raw=[
 ["photo","Front bumper damage","Jul 21","3.2 MB","Image","#0BB3FF",""],
 ["photo","Engine bay — before","Jul 21","2.8 MB","Image","#0A5ED7",""],
 ["photo","Engine bay — after","Jul 22","2.9 MB","Image","#0A5ED7",""],
 ["video","Diagnostic walkthrough","Jul 21","28 MB","Video","#F97316","1:42"],
 ["photo","Brake pad wear","Jul 21","1.9 MB","Image","#0B1F3B",""],
 ["doc","Inspection checklist","Jul 21","640 KB","FileText","#64748B",""],
 ["photo","Odometer reading","Jul 21","1.1 MB","Image","#0BB3FF",""],
 ["video","Test drive recording","Jul 23","64 MB","Video","#F97316","3:08"],
 ["photo","Delivery handover","Jul 23","2.4 MB","Image","#0A5ED7",""],
 ["doc","Signed delivery note","Jul 23","320 KB","FileText","#64748B",""]
];
const bgFor=fg=>"linear-gradient(135deg,"+fg+"14,"+fg+"08)";
const media=raw.filter(m=>filter==="all"||m[0]===filter).map(m=>({name:m[1],date:m[2],size:m[3],icon:m[4],fg:m[5],bg:bgFor(m[5]),isVideo:m[0]==="video",duration:m[6]}));
const extra={tabs,media,t:{title:"Media Gallery"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Media Gallery" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ display: "flex", gap: "8px" }}>
            {list(V.tabs).map((tb: any, $index: number) => (
              <React.Fragment key={$index}>
                <button onClick={tb?.click} style={css(tb?.style)}>
                  {tb?.label}
                </button>
              </React.Fragment>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: "16px" }}>
            {list(V.media).map((m: any, $index: number) => (
              <React.Fragment key={$index}>
                <div className={cx(undefined, pseudo("hover", "box-shadow:var(--shadow-lg);border-color:rgba(10,94,215,.3)"))} style={{ borderRadius: "14px", overflow: "hidden", border: "1px solid var(--border-default)", background: "var(--surface-card)", cursor: "pointer", transition: "all .2s ease" }}>
                  <div style={css(`height:130px;background:${m?.bg ?? ""};display:flex;align-items:center;justify-content:center;position:relative`)}>
                    <Icon name={m?.icon} size="30" style={css(`color:${m?.fg ?? ""};opacity:.35`)} />
                    {m?.isVideo ? (
                      <>
                        <span style={{ position: "absolute", bottom: "8px", insetInlineEnd: "8px", padding: "2px 6px", borderRadius: "4px", background: "rgba(11,31,59,.75)", color: "#fff", fontFamily: "var(--font-mono)", fontSize: "10px" }}>
                          {m?.duration}
                        </span>
                      </>
                    ) : null}
                  </div>
                  <div style={{ padding: "10px" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "500", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {m?.name}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "10px", color: "var(--text-muted)" }}>
                      {m?.date}
                      {" · "}
                      {m?.size}
                    </p>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIMediaGallery);
