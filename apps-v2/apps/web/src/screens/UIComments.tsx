/**
 * UIComments — GENERATED from project/UI.Comments.dc.html by tools/dc2tsx.mjs.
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

class UIComments extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const t=s=>s;const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const rRole=pill("rgba(10,94,215,.1)","#0A5ED7");const rTech=pill("rgba(11,179,255,.1)","#0BB3FF");const rCust=pill("rgba(100,116,139,.1)","#64748B");
const comments=[
 {author:"Fatima Al-Zahrani",initial:"F",role:"Service Advisor",roleStyle:rRole,time:"2 hours ago",text:"Customer approved the extra brake pad replacement over the phone. Estimate updated to SAR 1,250.",likes:"3",indent:0},
 {author:"Yousef Al-Otaibi",initial:"Y",role:"Technician",roleStyle:rTech,time:"1 hour ago",text:"Noted. Starting on the front pads now — should be done before 2 PM.",likes:"1",indent:46},
 {author:"Ahmed Al-Rashid",initial:"A",role:"Customer",roleStyle:rCust,time:"45 min ago",text:"Thanks! Please also check the AC while it's in the bay.",likes:"0",indent:0},
 {author:"Fatima Al-Zahrani",initial:"F",role:"Service Advisor",roleStyle:rRole,time:"30 min ago",text:"Added an AC diagnostic line item. No charge if nothing is found.",likes:"2",indent:46}
];
const extra={comments,count:String(comments.length),t:{title:"Comments",thread:"Job Card JC-A3F8B2C1",reply:"Reply",post:"Post",placeholder:"Write a comment..."}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Comments" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
          <div style={{ maxWidth: "720px", background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
              <span style={{ padding: "8px", borderRadius: "10px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)", display: "flex" }}>
                <Icon name="MessageSquare" size="16" />
              </span>
              <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.thread}
              </h3>
              <span style={{ fontSize: "12px", fontWeight: "600", padding: "2px 10px", borderRadius: "9999px", background: "rgba(10,94,215,.08)", color: "var(--salis-blue)" }}>
                {V.count}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {list(V.comments).map((c: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={css(`display:flex;gap:12px;margin-inline-start:${c?.indent ?? ""}px`)}>
                    <span style={{ width: "34px", height: "34px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                      {c?.initial}
                    </span>
                    <div style={{ flex: "1", minWidth: "0" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {c?.author}
                        </span>
                        <span style={css(c?.roleStyle)}>
                          {c?.role}
                        </span>
                        <span style={{ fontSize: "11px", color: "var(--text-faint)" }}>
                          {c?.time}
                        </span>
                      </div>
                      <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)", lineHeight: "1.6" }}>
                        {c?.text}
                      </p>
                      <div style={{ display: "flex", gap: "14px", marginTop: "6px" }}>
                        <button style={{ border: "none", background: "none", cursor: "pointer", padding: "0", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--salis-blue)", display: "flex", alignItems: "center", gap: "4px" }}>
                          <Icon name="CornerDownRight" size="11" />
                          {V.t?.reply}
                        </button>
                        <button style={{ border: "none", background: "none", cursor: "pointer", padding: "0", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
                          <Icon name="ThumbsUp" size="11" />
                          {c?.likes}
                        </button>
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "flex", gap: "10px", marginTop: "20px", paddingTop: "18px", borderTop: "1px solid var(--border-default)" }}>
              <span style={{ width: "34px", height: "34px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700", flexShrink: "0" }}>
                K
              </span>
              <input placeholder={V.t?.placeholder} style={{ flex: "1", height: "40px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
              <button style={{ height: "40px", padding: "0 16px", border: "none", borderRadius: "10px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "13px", fontWeight: "600" }}>
                {V.t?.post}
              </button>
            </div>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(UIComments);
