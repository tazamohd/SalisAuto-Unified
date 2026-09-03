/**
 * ModelSettingsMobile — GENERATED from project/ModelSettings.Mobile.dc.html by tools/dc2tsx.mjs.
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

class ModelSettingsMobile extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,model:null,temp:null,tokens:null,flags:null,drawer:false};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const mkNav=useMob=>NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="model-settings";return{label:t(it.l),icon:g.icon,href:(useMob?MH[it.r]:null)||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;const navGroups=mkNav(true);
const ic=(bg,fg)=>"padding:6px;border-radius:8px;background:"+bg+";color:"+fg+";display:flex";const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const sel=this.state.model??"sonnet";const temp=this.state.temp??30;const tk=this.state.tokens??8;
const flags=this.state.flags??{0:true,1:true,2:false,3:true};
const mkStyle=on=>"display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;border-radius:12px;cursor:pointer;transition:all .15s;background:"+(on?"rgba(10,94,215,.05)":"var(--surface-inset)")+";border:1.5px solid "+(on?"var(--salis-blue)":"var(--border-default)");
const mRaw=[["sonnet","Claude Sonnet 4.5","Balanced speed and depth — default for most agents"],["haiku","Claude Haiku 4","Fastest, lowest cost — for high-volume routine tasks"],["opus","Claude Opus 4","Deepest reasoning — for complex analysis and reports"]];
const models=mRaw.map(m=>({name:m[1],desc:t(m[2]),selected:sel===m[0],style:mkStyle(sel===m[0]),iconStyle:ic(sel===m[0]?"rgba(10,94,215,.12)":"rgba(100,116,139,.1)",sel===m[0]?"#0A5ED7":"#64748B"),pick:()=>this.setState({model:m[0]})}));
const tgRaw=[["Arabic Responses","Reply in Arabic when the user writes in Arabic"],["Cite Data Sources","Reference the records behind every answer"],["Auto-Execute Actions","Let agents act without confirmation"],["Log Conversations","Retain chat history for auditing"]];
const toggles=tgRaw.map((g,i)=>{const on=flags[i]!==false;return{label:t(g[0]),hint:t(g[1]),bg:on?"#0A5ED7":"#CBD5E1",pos:on?"22px":"2px",toggle:()=>this.setState(s=>({flags:{...s.flags,[i]:!s.flags[i]}}))};});
const extra={models,toggles,tempPct:String(temp),tempVal:(temp/100).toFixed(2),tokensRaw:String(tk),tokensVal:(tk*1024).toLocaleString(),
 setTemp:e=>this.setState({temp:Number(e.target.value)}),setTokens:e=>this.setState({tokens:Number(e.target.value)}),
 systemPromptVal:"You are the SALIS AUTO workshop assistant. Answer using live job card, inventory, and invoicing data. Always show SAR amounts with VAT noted separately. Be concise and operational.",
 t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Model Settings"),subtitle:t("AI Platform"),modelSel:t("AI Model"),params:t("Parameters"),temperature:t("Temperature"),temperatureHint:t("Lower is more precise, higher is more creative"),maxTokens:t("Max Tokens"),maxTokensHint:t("Maximum response length per request"),systemPrompt:t("System Prompt"),behavior:t("Behavior"),usage:t("Usage"),monthlyTokens:t("Tokens Used"),estCost:t("Estimated Cost"),saveBtn:t("Save Changes")}};
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",drawerOpen:this.state.drawer,openDrawer:()=>this.setState({drawer:true}),closeDrawer:()=>this.setState({drawer:false}),toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="ModelSettings-Mobile" className={V.rootClass} style={{ position: "relative", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <header style={{ height: "56px", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 12px", display: "flex", alignItems: "center", gap: "8px", boxShadow: "var(--shadow-sm)", position: "relative", zIndex: "5" }}>
          <button onClick={V.openDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "36px", height: "36px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
            <Icon name="Menu" size="20" />
          </button>
          <p style={{ margin: "0", flex: "1", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
            {V.t?.title}
          </p>
          <button onClick={V.toggleTheme} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "34px", height: "34px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", flexShrink: "0" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </header>
        <main style={{ height: "calc(100vh - 56px)", overflowY: "auto" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px", animation: "fadeUp .3s ease" }}>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.modelSel}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {list(V.models).map((m: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <button onClick={m?.pick} style={css(m?.style)}>
                      <span style={css(m?.iconStyle)}>
                        <Icon name="Cpu" size="15" />
                      </span>
                      <div style={{ flex: "1", minWidth: "0", textAlign: "start" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {m?.name}
                        </p>
                        <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {m?.desc}
                        </p>
                      </div>
                      {m?.selected ? (
                        <>
                          <Icon name="CheckCircle" size="16" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                        </>
                      ) : null}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)", display: "flex", flexDirection: "column", gap: "16px" }}>
              <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.params}
              </h3>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    {V.t?.temperature}
                  </label>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    {V.tempVal}
                  </span>
                </div>
                <input type="range" min="0" max="100" value={V.tempPct ?? ""} onChange={V.setTemp} style={{ width: "100%", accentColor: "#0A5ED7" }} />
              </div>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <label style={{ fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                    {V.t?.maxTokens}
                  </label>
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                    {V.tokensVal}
                  </span>
                </div>
                <input type="range" min="1" max="32" value={V.tokensRaw ?? ""} onChange={V.setTokens} style={{ width: "100%", accentColor: "#0A5ED7" }} />
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", borderRadius: "14px", padding: "16px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
              <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.behavior}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {list(V.toggles).map((tg: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span style={{ flex: "1", fontSize: "13px", color: "var(--text-heading)" }}>
                        {tg?.label}
                      </span>
                      <button onClick={tg?.toggle} style={css(`width:44px;height:24px;border-radius:9999px;border:none;cursor:pointer;position:relative;flex-shrink:0;background:${tg?.bg ?? ""}`)}>
                        <span style={css(`position:absolute;top:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);inset-inline-start:${tg?.pos ?? ""}`)} />
                      </button>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <button style={{ height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
              {V.t?.saveBtn}
            </button>
          </div>
        </main>
        {V.drawerOpen ? (
          <>
            <div onClick={V.closeDrawer} style={{ position: "fixed", inset: "0", background: "rgba(0,0,0,.45)", zIndex: "20" }} />
            <aside style={{ position: "fixed", top: "0", bottom: "0", insetInlineStart: "0", width: "78%", maxWidth: "300px", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", zIndex: "21", boxShadow: "var(--shadow-lg)" }}>
              <div style={{ padding: "14px 12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                  <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                    {V.userInitial}
                  </span>
                  <div style={{ flex: "1", minWidth: "0" }}>
                    <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)" }}>
                      {V.userName}
                    </p>
                    <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                      PRO
                    </span>
                  </div>
                </div>
                <button onClick={V.closeDrawer} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-primary)", flexShrink: "0" }}>
                  <Icon name="X" size="18" />
                </button>
              </div>
              <nav style={{ flex: "1", padding: "8px 12px", overflowY: "auto" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {list(V.navGroups).map((g: any, $index: number) => (
                    <React.Fragment key={$index}>
                      <div>
                        <button onClick={g?.toggle} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1)"))} style={{ width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "800", fontSize: "13px", textTransform: "uppercase", letterSpacing: ".05em", color: "var(--text-primary)" }}>
                          <span>
                            {g?.label}
                          </span>
                          <span style={{ flex: "1" }} />
                          <Icon name={g?.chev} size="12" style={{ color: "var(--text-muted)" }} />
                        </button>
                        {g?.open ? (
                          <>
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                              {list(g?.items).map((it: any, $index: number) => (
                                <React.Fragment key={$index}>
                                  <a href={it?.href} style={css(it?.style)}>
                                    <Icon name={it?.icon} size="14" />
                                    <span>
                                      {it?.label}
                                    </span>
                                  </a>
                                </React.Fragment>
                              ))}
                            </div>
                          </>
                        ) : null}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </nav>
              <div style={{ padding: "12px", borderTop: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "8px" }}>
                <button onClick={V.toggleLang} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
                  <Icon name="Globe" size="14" />
                  <span>
                    {V.langLabel}
                  </span>
                </button>
                <a href={"/login"} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)" }}>
                  <Icon name="LogOut" size="16" />
                  <span>
                    {V.t?.logout}
                  </span>
                </a>
              </div>
            </aside>
          </>
        ) : null}
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ModelSettingsMobile);
