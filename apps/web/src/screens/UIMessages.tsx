/**
 * UIMessages — GENERATED from project/UI.Messages.dc.html by tools/dc2tsx.mjs.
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

class UIMessages extends DCLogic<Props, any> {
state={dark:null};renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const conversations=[{name:"Ahmed Al-Rashid",initial:"A",preview:"Great, thank you!",time:"10:33 AM",unread:false,unreadCount:"0",bg:"rgba(10,94,215,.04)"},{name:"Fatima Al-Zahrani",initial:"F",preview:"Is the part available?",time:"9:15 AM",unread:true,unreadCount:"2",bg:"transparent"},{name:"Omar Al-Ghamdi",initial:"O",preview:"I'll bring the car tomorrow",time:"Yesterday",unread:false,unreadCount:"0",bg:"transparent"},{name:"Mohammed Hassan",initial:"M",preview:"Please send the invoice",time:"Jul 20",unread:true,unreadCount:"1",bg:"transparent"},{name:"Sara Al-Mutairi",initial:"S",preview:"Thanks for the great service",time:"Jul 19",unread:false,unreadCount:"0",bg:"transparent"}];const extra={conversations,t:{title:"Messages"}};
return{rootClass:dark?"dark":"",dir:"ltr",themeIcon:dark?"Sun":"Moon",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Messages" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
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
        <div style={{ padding: "24px", animation: "fadeUp .3s ease" }}>
          <div style={{ display: "flex", gap: "20px", height: "calc(100vh - 104px)" }}>
            <div style={{ width: "300px", background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ padding: "14px", borderBottom: "1px solid var(--border-default)" }}>
                <span style={{ position: "relative", display: "flex", alignItems: "center" }}>
                  <Icon name="Search" size="14" style={{ position: "absolute", left: "10px", color: "var(--text-muted)" }} />
                  <input placeholder="Search messages..." style={{ width: "100%", height: "36px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 10px 0 30px", fontSize: "12px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box" }} />
                </span>
              </div>
              <div style={{ flex: "1", overflowY: "auto" }}>
                {list(V.conversations).map((c: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.04)"))} style={css(`display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--border-default);cursor:pointer;background:${c?.bg ?? ""}`)}>
                      <span style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: "0" }}>
                        {c?.initial}
                      </span>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                            {c?.name}
                          </p>
                          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                            {c?.time}
                          </span>
                        </div>
                        <p style={{ margin: "2px 0 0", fontSize: "12px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {c?.preview}
                        </p>
                      </div>
                      {c?.unread ? (
                        <>
                          <span style={{ width: "18px", height: "18px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", fontWeight: "700", flexShrink: "0" }}>
                            {c?.unreadCount}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ flex: "1", background: "var(--surface-card)", borderRadius: "16px", border: "1px solid var(--border-default)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "32px", height: "32px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", fontWeight: "700" }}>
                  A
                </span>
                <div>
                  <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                    Ahmed Al-Rashid
                  </p>
                  <p style={{ margin: "0", fontSize: "11px", color: "var(--salis-blue)" }}>
                    Online
                  </p>
                </div>
              </div>
              <div style={{ flex: "1", padding: "18px", display: "flex", flexDirection: "column", gap: "12px", overflowY: "auto" }}>
                <div style={{ alignSelf: "flex-start", maxWidth: "70%", padding: "12px 16px", borderRadius: "14px 14px 14px 4px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                    Hi, when will my car be ready?
                  </p>
                  <span style={{ display: "block", marginTop: "4px", fontSize: "10px", color: "var(--text-faint)" }}>
                    10:30 AM
                  </span>
                </div>
                <div style={{ alignSelf: "flex-end", maxWidth: "70%", padding: "12px 16px", borderRadius: "14px 14px 4px 14px", background: "var(--salis-gradient)", color: "#fff" }}>
                  <p style={{ margin: "0", fontSize: "13px" }}>
                    Your Camry is in the QC stage now. Should be ready by 4 PM today.
                  </p>
                  <span style={{ display: "block", marginTop: "4px", fontSize: "10px", opacity: ".7" }}>
                    10:32 AM
                  </span>
                </div>
                <div style={{ alignSelf: "flex-start", maxWidth: "70%", padding: "12px 16px", borderRadius: "14px 14px 14px 4px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <p style={{ margin: "0", fontSize: "13px", color: "var(--text-body)" }}>
                    Great, thank you!
                  </p>
                  <span style={{ display: "block", marginTop: "4px", fontSize: "10px", color: "var(--text-faint)" }}>
                    10:33 AM
                  </span>
                </div>
              </div>
              <div style={{ padding: "14px 18px", borderTop: "1px solid var(--border-default)", display: "flex", gap: "10px" }}>
                <input placeholder="Type a message..." style={{ flex: "1", height: "40px", borderRadius: "10px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "0 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none" }} />
                <button style={{ width: "40px", height: "40px", borderRadius: "10px", border: "none", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name="Send" size="16" />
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

export default withScreenRuntime(UIMessages);
