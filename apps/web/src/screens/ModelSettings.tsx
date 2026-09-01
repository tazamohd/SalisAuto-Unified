/**
 * ModelSettings — GENERATED from project/ModelSettings.dc.html by tools/dc2tsx.mjs.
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

class ModelSettings extends DCLogic<Props, any> {
state={dark:null,lang:null,open:null,data:null,model:null,temp:null,tokens:null,flags:null};componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}renderVals(){const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const MH=D?D.MOBILE_HREF:{};const open=this.state.open??NAV.map(g=>g.label);const mkNav=useMob=>NAV.map(g=>{const isOpen=open.includes(g.label);return{label:t(g.label),open:isOpen,chev:isOpen?"ChevronDown":(rtl?"ChevronLeft":"ChevronRight"),toggle:()=>this.setState({open:isOpen?open.filter(x=>x!==g.label):[...open,g.label]}),items:g.items.map(it=>{const on=it.r==="model-settings";return{label:t(it.l),icon:g.icon,href:(useMob?MH[it.r]:null)||it.href||"#",style:"display:flex;align-items:center;gap:8px;padding:6px 12px;padding-inline-start:24px;border-radius:6px;cursor:pointer;font-family:var(--font-action);font-weight:500;font-size:12px;white-space:nowrap;overflow:hidden;text-decoration:none;"+(on?"background:var(--salis-gradient-r);color:#fff;box-shadow:var(--shadow)":"color:var(--text-primary)")}})};});const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;const navGroups=mkNav(false);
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
return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})},userName,userInitial:userName.trim()[0]||"K",navGroups,...extra};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Model Settings" className={V.rootClass} style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <aside style={{ width: "280px", flexShrink: "0", background: "var(--surface-sidebar)", borderInlineEnd: "1px solid var(--border-default)", display: "flex", flexDirection: "column", height: "100vh" }}>
          <div style={{ padding: "12px 12px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: "var(--salis-gradient)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: "700", flexShrink: "0" }}>
                {V.userInitial}
              </span>
              <div style={{ flex: "1", minWidth: "0" }}>
                <p style={{ margin: "0", fontSize: "12px", fontWeight: "600", color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {V.userName}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "rgba(10,94,215,.12)", color: "var(--salis-blue)" }}>
                    {V.t?.admin}
                  </span>
                  <span style={{ fontSize: "10px", fontWeight: "600", padding: "1px 6px", borderRadius: "9999px", background: "var(--salis-gradient)", color: "#fff" }}>
                    PRO
                  </span>
                </div>
              </div>
            </div>
          </div>
          <nav style={{ flex: "1", padding: "12px", overflowY: "auto" }}>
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
            <button onClick={V.toggleLang} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.08);color:var(--salis-blue)"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", border: "none", background: "none", borderRadius: "6px", cursor: "pointer", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-muted)" }}>
              <Icon name="Globe" size="14" />
              <span>
                {V.langLabel}
              </span>
            </button>
            <a href={"/login"} className={cx(undefined, pseudo("hover", "background:var(--salis-orange);color:#fff"))} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 8px", borderRadius: "6px", fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--salis-orange)", height: "32px", boxSizing: "border-box" }}>
              <Icon name="LogOut" size="16" />
              <span>
                {V.t?.logout}
              </span>
            </a>
          </div>
        </aside>
        <div style={{ flex: "1", display: "flex", flexDirection: "column", minWidth: "0" }}>
          <header style={{ height: "56px", flexShrink: "0", background: "var(--surface-sidebar)", borderBottom: "1px solid var(--border-default)", padding: "0 24px", display: "flex", alignItems: "center", gap: "12px", boxShadow: "var(--shadow-sm)" }}>
            <div style={{ flex: "1" }} />
            <button onClick={V.toggleTheme} className={cx(undefined, pseudo("hover", "background:rgba(10,94,215,.1);color:var(--salis-blue)"))} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)" }}>
              <Icon name={V.themeIcon} size="16" />
            </button>
          </header>
          <main style={{ flex: "1", overflow: "auto" }}>
            <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "24px", animation: "fadeUp .3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div style={{ position: "relative" }}>
                    <div style={{ position: "absolute", inset: "0", background: "#0A5ED7", borderRadius: "16px", filter: "blur(12px)", opacity: ".3" }} />
                    <div style={{ position: "relative", padding: "12px", borderRadius: "16px", background: "var(--salis-gradient)", boxShadow: "0 20px 25px -5px rgba(10,94,215,.25)", color: "#fff", display: "flex" }}>
                      <Icon name="SlidersHorizontal" size="28" />
                    </div>
                  </div>
                  <div>
                    <h1 style={{ margin: "0", fontSize: "30px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)" }}>
                      {V.t?.title}
                    </h1>
                    <p style={{ margin: "2px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                      {V.t?.subtitle}
                    </p>
                  </div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "24px", alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.modelSel}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      {list(V.models).map((m: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <button onClick={m?.pick} style={css(m?.style)}>
                            <span style={css(m?.iconStyle)}>
                              <Icon name="Cpu" size="16" />
                            </span>
                            <div style={{ flex: "1", minWidth: "0", textAlign: "start" }}>
                              <p style={{ margin: "0", fontSize: "14px", fontWeight: "600", color: "var(--text-heading)" }}>
                                {m?.name}
                              </p>
                              <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                                {m?.desc}
                              </p>
                            </div>
                            {m?.selected ? (
                              <>
                                <Icon name="CheckCircle" size="18" style={{ color: "var(--salis-blue)", flexShrink: "0" }} />
                              </>
                            ) : null}
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "24px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.params}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.temperature}
                          </label>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {V.tempVal}
                          </span>
                        </div>
                        <input type="range" min="0" max="100" value={V.tempPct ?? ""} onChange={V.setTemp} style={{ width: "100%", accentColor: "#0A5ED7" }} />
                        <p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.temperatureHint}
                        </p>
                      </div>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                          <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                            {V.t?.maxTokens}
                          </label>
                          <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: "600", color: "var(--salis-blue)" }}>
                            {V.tokensVal}
                          </span>
                        </div>
                        <input type="range" min="1" max="32" value={V.tokensRaw ?? ""} onChange={V.setTokens} style={{ width: "100%", accentColor: "#0A5ED7" }} />
                        <p style={{ margin: "4px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                          {V.t?.maxTokensHint}
                        </p>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <label style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "500", color: "var(--text-primary)" }}>
                          {V.t?.systemPrompt}
                        </label>
                        <textarea rows="4" style={{ borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontSize: "13px", color: "var(--text-primary)", outline: "none", resize: "vertical", fontFamily: "var(--font-ui)", lineHeight: "1.6" }}>
                          {V.systemPromptVal}
                        </textarea>
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 14px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.behavior}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      {list(V.toggles).map((tg: any, $index: number) => (
                        <React.Fragment key={$index}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ flex: "1", minWidth: "0" }}>
                              <p style={{ margin: "0", fontSize: "13px", fontWeight: "500", color: "var(--text-heading)" }}>
                                {tg?.label}
                              </p>
                              <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                                {tg?.hint}
                              </p>
                            </div>
                            <button onClick={tg?.toggle} style={css(`width:44px;height:24px;border-radius:9999px;border:none;cursor:pointer;position:relative;flex-shrink:0;transition:background .2s;background:${tg?.bg ?? ""}`)}>
                              <span style={css(`position:absolute;top:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.2);transition:inset-inline-start .2s;inset-inline-start:${tg?.pos ?? ""}`)} />
                            </button>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                  <div style={{ background: "var(--surface-card)", borderRadius: "16px", padding: "20px", border: "1px solid var(--border-default)", boxShadow: "var(--shadow-sm)" }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {V.t?.usage}
                    </h3>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
                          <span style={{ color: "var(--text-muted)" }}>
                            {V.t?.monthlyTokens}
                          </span>
                          <span style={{ fontFamily: "var(--font-mono)", color: "var(--text-body)" }}>
                            2.4M / 5M
                          </span>
                        </div>
                        <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: "48%", background: "var(--salis-gradient-r)", borderRadius: "9999px" }} />
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                        <span style={{ color: "var(--text-muted)" }}>
                          {V.t?.estCost}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-heading)" }}>
                          SAR 1,840
                        </span>
                      </div>
                    </div>
                  </div>
                  <button style={{ height: "44px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", cursor: "pointer", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(10,94,215,.25)" }}>
                    {V.t?.saveBtn}
                  </button>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(ModelSettings);
