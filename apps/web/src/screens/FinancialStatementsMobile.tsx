/**
 * FinancialStatementsMobile — GENERATED from project/FinancialStatements.Mobile.dc.html by tools/dc2tsx.mjs.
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

class FinancialStatementsMobile extends DCLogic<Props, any> {

  state={dark:null,lang:null,data:null,stmt:null,menu:false};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({data:m}));}
  renderVals(){

const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
const rtl=lang==="ar",D=this.state.data;const t=s=>rtl&&D?(D.AR[s]||s):s;
const ic=(bg,fg)=>"padding:8px;border-radius:10px;background:"+bg+";color:"+fg+";display:flex";
const pill=(bg,fg)=>"display:inline-flex;align-items:center;border-radius:9999px;padding:2px 10px;font-size:11px;font-weight:500;background:"+bg+";color:"+fg;
const NAV=D?(D.navFor?D.navFor(D.NAV):D.NAV):[];const open=this.state.open??NAV.map(g=>g.label);

const _rid=(D&&D.currentRole)?D.currentRole():null;const _rl=((D&&D.ROLES)||[]).find(x=>x.id===_rid);const userName=_rl?(rtl?_rl.demo.ar:_rl.demo.name):(this.props.userName??"Khalid Al-Amri");const roleLabel=_rl?(rtl?_rl.ar:_rl.label):null;
const pick=this.state.stmt??"tb";
const tabStyle=a=>"display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 15px;border-radius:9px;cursor:pointer;font-family:var(--font-action);font-size:13px;font-weight:500;"+(a?"background:var(--salis-gradient);color:#fff;border:none":"background:var(--surface-card);color:var(--text-body);border:1px solid var(--border-default)");
const tabs=[["tb","Trial Balance","Scale"],["is","Income Statement","TrendingUp"],["bs","Balance Sheet","Landmark"],["cf","Cash Flow Statement","ArrowUpDown"]].map(x=>({label:t(x[1]),icon:x[2],click:()=>this.setState({stmt:x[0]}),style:tabStyle(pick===x[0])}));
const hS=(a)=>"height:42px;padding:0 22px;text-align:"+a+";font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted);border-bottom:1px solid var(--border-default)";
const cols4=(a,b,c,dd)=>[[a,"start"],[b,"end"],[c,"end"],[dd,"end"]].map(x=>({label:x[0],style:hS(x[1])}));
const L=(indent,bold)=>"padding:11px 22px;padding-inline-start:"+(22+indent*18)+"px;border-bottom:1px solid var(--border-default);font-size:13px;"+(bold?"font-weight:700;color:var(--text-heading)":"color:var(--text-body)");
const N=(bold,color)=>"padding:11px 22px;border-bottom:1px solid var(--border-default);text-align:end;font-family:var(--font-mono);font-size:13px;"+(bold?"font-weight:700;":"")+"color:"+(color||"var(--text-heading)");
const rowTotal="background:rgba(10,94,215,.04)";
const r=(label,indent,c1,c2,c3,opt)=>({label,c1:c1||"",c2:c2||"",c3:c3||"",rowStyle:(opt&&opt.total)?rowTotal:"",labelStyle:L(indent,!!(opt&&opt.bold)),c1Style:N(!!(opt&&opt.bold)),c2Style:N(!!(opt&&opt.bold)),c3Style:N(!!(opt&&opt.bold),(opt&&opt.c3Color)||null)});
const okPill=pill("rgba(10,94,215,.12)","#0A5ED7");
const bar=(label,amount,pct,color)=>({label:t(label),amount,pct:String(pct),color});
const STMT={
 tb:{name:t("Trial Balance"),note:t("As at 31 Jul 2026 · SAR"),balanced:t("Balanced"),balancedStyle:okPill,
  cols:cols4(t("Account"),t("Debit"),t("Credit"),t("Balance")),
  rows:[
   r(t("Cash & Bank"),0,"842,500","—","842,500"),
   r(t("Accounts Receivable"),0,"156,200","—","156,200"),
   r(t("Inventory"),0,"234,800","—","234,800"),
   r(t("Fixed Assets"),0,"1,450,000","—","1,450,000"),
   r(t("Accounts Payable"),0,"—","98,400","(98,400)"),
   r(t("VAT Payable"),0,"—","42,150","(42,150)"),
   r(t("Owner's Equity"),0,"—","2,800,000","(2,800,000)"),
   r(t("Service Revenue"),0,"—","1,284,500","(1,284,500)"),
   r(t("Cost of Services"),0,"645,200","—","645,200"),
   r(t("Operating Expenses"),0,"312,400","—","312,400"),
   r(t("Total"),0,"3,641,100","4,225,050","—",{bold:true,total:true})],
  bars:[bar("Assets","SAR 2.68M",100,"var(--salis-gradient-r)"),bar("Liabilities","SAR 140K",5,"#F97316"),bar("Equity","SAR 2.8M",100,"#0B1F3B"),bar("Revenue","SAR 1.28M",48,"#0BB3FF"),bar("Expenses","SAR 957K",36,"#64748B")]},
 is:{name:t("Income Statement"),note:t("1 Jan – 31 Jul 2026 · SAR"),balanced:t("Net Profit")+" 25.5%",balancedStyle:okPill,
  cols:cols4(t("Line"),t("This Period"),t("Prior Period"),t("Variance")),
  rows:[
   r(t("Service Revenue"),0,"1,284,500","1,142,000","+12.5%",{c3Color:"var(--salis-blue)"}),
   r(t("Parts Revenue"),0,"286,400","248,900","+15.1%",{c3Color:"var(--salis-blue)"}),
   r(t("Total Revenue"),0,"1,570,900","1,390,900","+12.9%",{bold:true,total:true,c3Color:"var(--salis-blue)"}),
   r(t("Cost of Services"),1,"(645,200)","(602,400)","+7.1%"),
   r(t("Parts Cost"),1,"(198,300)","(176,100)","+12.6%"),
   r(t("Gross Profit"),0,"727,400","612,400","+18.8%",{bold:true,total:true,c3Color:"var(--salis-blue)"}),
   r(t("Salaries & Wages"),1,"(248,000)","(232,000)","+6.9%"),
   r(t("Rent"),1,"(175,000)","(175,000)","0.0%"),
   r(t("Utilities"),1,"(38,400)","(34,200)","+12.3%"),
   r(t("Marketing"),1,"(26,500)","(18,900)","+40.2%",{c3Color:"#F97316"}),
   r(t("Operating Expenses"),0,"(487,900)","(460,100)","+6.0%",{bold:true,total:true}),
   r(t("Net Profit"),0,"239,500","152,300","+57.3%",{bold:true,total:true,c3Color:"var(--salis-blue)"})],
  bars:[bar("Service Revenue","SAR 1.28M",100,"var(--salis-gradient-r)"),bar("Parts Revenue","SAR 286K",22,"#0BB3FF"),bar("Cost of Services","SAR 645K",50,"#F97316"),bar("Operating Expenses","SAR 488K",38,"#64748B"),bar("Net Profit","SAR 240K",19,"#0B1F3B")]},
 bs:{name:t("Balance Sheet"),note:t("As at 31 Jul 2026 · SAR"),balanced:t("Balanced"),balancedStyle:okPill,
  cols:cols4(t("Line"),t("Current"),t("Prior Year"),t("Change")),
  rows:[
   r(t("Current Assets"),0,"","","",{bold:true}),
   r(t("Cash & Bank"),1,"842,500","683,200","+159,300"),
   r(t("Accounts Receivable"),1,"156,200","148,900","+7,300"),
   r(t("Inventory"),1,"234,800","227,100","+7,700"),
   r(t("Total Current Assets"),0,"1,233,500","1,059,200","+174,300",{bold:true,total:true}),
   r(t("Fixed Assets"),1,"1,450,000","1,495,000","(45,000)"),
   r(t("Total Assets"),0,"2,683,500","2,554,200","+129,300",{bold:true,total:true,c3Color:"var(--salis-blue)"}),
   r(t("Accounts Payable"),1,"98,400","112,600","(14,200)"),
   r(t("VAT Payable"),1,"42,150","38,200","+3,950"),
   r(t("Total Liabilities"),0,"140,550","150,800","(10,250)",{bold:true,total:true}),
   r(t("Owner's Equity"),1,"2,303,450","2,251,100","+52,350"),
   r(t("Retained Earnings"),1,"239,500","152,300","+87,200"),
   r(t("Total Equity & Liabilities"),0,"2,683,500","2,554,200","+129,300",{bold:true,total:true,c3Color:"var(--salis-blue)"})],
  bars:[bar("Cash & Bank","SAR 842K",58,"var(--salis-gradient-r)"),bar("Fixed Assets","SAR 1.45M",100,"#0B1F3B"),bar("Inventory","SAR 235K",16,"#0BB3FF"),bar("Receivables","SAR 156K",11,"#F97316"),bar("Liabilities","SAR 141K",10,"#64748B")]},
 cf:{name:t("Cash Flow Statement"),note:t("1 Jan – 31 Jul 2026 · SAR"),balanced:t("Net")+" +159,300",balancedStyle:okPill,
  cols:cols4(t("Line"),t("This Period"),t("Prior Period"),t("Variance")),
  rows:[
   r(t("Operating Activities"),0,"","","",{bold:true}),
   r(t("Net Profit"),1,"239,500","152,300","+87,200"),
   r(t("Depreciation"),1,"45,000","45,000","0"),
   r(t("Change in Receivables"),1,"(7,300)","(12,400)","+5,100"),
   r(t("Change in Payables"),1,"(14,200)","8,900","(23,100)"),
   r(t("Net Operating Cash"),0,"263,000","193,800","+69,200",{bold:true,total:true,c3Color:"var(--salis-blue)"}),
   r(t("Investing Activities"),0,"","","",{bold:true}),
   r(t("Equipment Purchase"),1,"(45,000)","(28,000)","(17,000)"),
   r(t("Net Investing Cash"),0,"(45,000)","(28,000)","(17,000)",{bold:true,total:true}),
   r(t("Financing Activities"),0,"","","",{bold:true}),
   r(t("Owner Drawings"),1,"(58,700)","(52,000)","(6,700)"),
   r(t("Net Financing Cash"),0,"(58,700)","(52,000)","(6,700)",{bold:true,total:true}),
   r(t("Net Change in Cash"),0,"159,300","113,800","+45,500",{bold:true,total:true,c3Color:"var(--salis-blue)"})],
  bars:[bar("Operating","SAR 263K",100,"var(--salis-gradient-r)"),bar("Investing","-SAR 45K",17,"#F97316"),bar("Financing","-SAR 59K",22,"#64748B"),bar("Net Change","SAR 159K",60,"#0BB3FF")]}
};
const stmt=STMT[pick];
const kpis=[
 {icon:"Banknote",label:t("Total Revenue"),value:"SAR 1.57M",iconStyle:ic("rgba(10,94,215,.09)","#0A5ED7"),sub:"+12.9% "+t("vs Last Period"),subColor:"var(--salis-blue)"},
 {icon:"TrendingUp",label:t("Net Profit"),value:"SAR 240K",iconStyle:ic("rgba(11,179,255,.09)","#0BB3FF"),sub:"25.5% "+t("margin"),subColor:"var(--salis-blue)"},
 {icon:"Landmark",label:t("Total Assets"),value:"SAR 2.68M",iconStyle:ic("rgba(11,31,59,.09)","#0B1F3B"),sub:"+SAR 129K "+t("YTD"),subColor:"var(--text-muted)"},
 {icon:"Wallet",label:t("Cash Position"),value:"SAR 842K",iconStyle:ic("rgba(249,115,22,.09)","#F97316"),sub:"+SAR 159K "+t("YTD"),subColor:"var(--salis-blue)"}
];
const ratios=[
 {label:t("Current Ratio"),hint:t("Current assets / liabilities"),value:"8.8x",color:"var(--salis-blue)"},
 {label:t("Gross Margin"),hint:t("Gross profit / revenue"),value:"46.3%",color:"var(--salis-blue)"},
 {label:t("Net Margin"),hint:t("Net profit / revenue"),value:"15.2%",color:"var(--salis-blue)"},
 {label:t("Inventory Turnover"),hint:t("Annualised"),value:"4.2x",color:"var(--salis-blue)"},
 {label:t("Receivable Days"),hint:t("Average collection period"),value:"27 "+t("days"),color:"#F97316"}
];
const compliance=[
 {label:t("ZATCA e-invoicing"),status:t("Compliant"),icon:"CheckCircle",color:"var(--salis-blue)"},
 {label:t("VAT Return")+" Q2 2026",status:t("Filed"),icon:"CheckCircle",color:"var(--salis-blue)"},
 {label:t("Zakat assessment"),status:t("Due Nov 2026"),icon:"Clock",color:"#F97316"}
];
const extra={tabs,stmt,kpis,ratios,compliance,
 t:{admin:roleLabel||t("ADMIN"),logout:t("Logout"),title:t("Financial Statements"),subtitle:t("Accounting")+" · "+t("IFRS for SMEs"),period:"Jan – Jul 2026",export:t("Export"),
 composition:t("Composition"),ratios:t("Key Ratios"),compliance:t("Compliance Status")}};

  const kpisM=kpis.map(x=>({...x,iconStyle:String(x.iconStyle||"").replace("display:flex","display:inline-flex")+";align-self:flex-start;width:fit-content"}));
  const FS_CL=(stmt.cols||[]).map(c=>c.label);
  const stmtRowsM=(stmt.rows||[]).map(rw=>{
    const pad=parseInt(String(rw.labelStyle||"").match(/padding-inline-start:(\d+)px/)?.[1]||"22",10);
    const ind=Math.max(0,Math.round((pad-22)/18));
    const total=!!String(rw.rowStyle||"").trim();
    const bold=/font-weight:700/.test(String(rw.labelStyle||""));
    const cells=[[FS_CL[1],rw.c1],[FS_CL[2],rw.c2],[FS_CL[3],rw.c3]]
      .filter(x=>x[1]!==""&&x[1]!=null)
      .map(x=>({label:x[0]||"",value:x[1],
        valStyle:"margin:2px 0 0;font-size:13.5px;font-family:var(--font-mono);font-weight:"+(bold||total?"800":"600")+";color:"+(total?"var(--salis-blue)":"var(--text-heading)")+";white-space:nowrap"}));
    return {label:rw.label,cells,
      cardStyle:"padding:12px 14px;padding-inline-start:"+(14+ind*13)+"px;border-bottom:1px solid var(--border-default);display:flex;flex-direction:column;gap:7px;"+(total?"background:rgba(10,94,215,.05)":""),
      labelStyle:"margin:0;font-size:13px;font-weight:"+(bold||total?"800":"500")+";color:"+(bold||total?"var(--text-heading)":"var(--text-body)")+";text-wrap:pretty"};
  });
  const FS_IDS=["tb","is","bs","cf"];
  const tabsM=tabs.map((x,i)=>{const a=FS_IDS[i]===pick;return{...x,mStyle:"display:inline-flex;align-items:center;gap:6px;height:44px;padding:0 14px;border-radius:9px;border:1px solid "+(a?"transparent":"var(--border-default)")+";background:"+(a?"var(--salis-gradient)":"var(--surface-card)")+";color:"+(a?"#fff":"var(--text-body)")+";font-family:var(--font-action);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;flex-shrink:0"};});
  return{...extra,tabs:tabsM,kpis:kpisM,stmtRowsM,balancedStyleM:String(stmt.balancedStyle||"")+";white-space:nowrap;flex-shrink:0",rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",langLabel:rtl?"English":"عربي",
    backChev:rtl?"ChevronRight":"ChevronLeft",
    toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark})},
    toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l})}};}
  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Financial Statements" className={V.rootClass} style={{ minHeight: "100vh", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)", display: "flex", flexDirection: "column", maxWidth: "430px", margin: "0 auto" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)", position: "sticky", top: "0", zIndex: "5" }}>
          <a href={"/financial-reports"} style={{ display: "flex", color: "var(--text-muted)", width: "44px", height: "44px", alignItems: "center", justifyContent: "flex-start" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1", minWidth: "0" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {V.t?.title}
            </h1>
            <p style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {V.t?.subtitle}
            </p>
          </div>
          <button onClick={V.toggleLang} style={{ height: "44px", minWidth: "44px", padding: "0 8px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", whiteSpace: "nowrap" }}>
            {V.langLabel}
          </button>
          <button onClick={V.toggleTheme} style={{ width: "44px", height: "44px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="18" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease" }}>
            <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "4px", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", margin: "0 -16px", paddingInline: "16px" }}>
              {list(V.tabs).map((tb: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={tb?.click} style={css(tb?.mStyle)}>
                    <Icon name={tb?.icon} size="14" style={{ flexShrink: "0", display: "block" }} />
                    <span style={{ whiteSpace: "nowrap" }}>
                      {tb?.label}
                    </span>
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {list(V.kpis).map((k: any, $index: number) => (
                <React.Fragment key={$index}>
                  <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "13px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <span style={css(k?.iconStyle)}>
                      <Icon name={k?.icon} size="15" />
                    </span>
                    <div>
                      <p style={{ margin: "0", fontSize: "10.5px", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {k?.label}
                      </p>
                      <p dir="ltr" style={{ margin: "3px 0 0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "900", color: "var(--text-heading)", whiteSpace: "nowrap" }}>
                        {k?.value}
                      </p>
                      <p style={css(`margin:2px 0 0;font-size:10.5px;font-weight:600;color:${k?.subColor ?? ""};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`)}>
                        {k?.sub}
                      </p>
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
              <div style={{ padding: "13px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <div style={{ flex: "1", minWidth: "0" }}>
                  <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)", textWrap: "pretty" }}>
                    {V.stmt?.name}
                  </h3>
                  <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                    {V.stmt?.note}
                  </p>
                </div>
                <span style={css(V.balancedStyleM)}>
                  {V.stmt?.balanced}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {list(V.stmtRowsM).map((sr: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={css(sr?.cardStyle)}>
                      <p style={css(sr?.labelStyle)}>
                        {sr?.label}
                      </p>
                      <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
                        {list(sr?.cells).map((cl: any, $index: number) => (
                          <React.Fragment key={$index}>
                            <div style={{ minWidth: "74px" }}>
                              <p style={{ margin: "0", fontSize: "9.5px", fontWeight: "700", letterSpacing: ".04em", textTransform: "uppercase", color: "var(--text-muted)", fontFamily: "var(--font-action)", whiteSpace: "nowrap" }}>
                                {cl?.label}
                              </p>
                              <p dir="ltr" style={css(cl?.valStyle)}>
                                {cl?.value}
                              </p>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px" }}>
              <h3 style={{ margin: "0 0 13px", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.composition}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
                {list(V.stmt?.bars).map((b: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "12px", marginBottom: "5px" }}>
                        <span style={{ color: "var(--text-body)", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {b?.label}
                        </span>
                        <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600", color: "var(--text-muted)", whiteSpace: "nowrap" }}>
                          {b?.amount}
                        </span>
                      </div>
                      <div style={{ height: "6px", background: "rgba(10,94,215,.08)", borderRadius: "9999px", overflow: "hidden" }}>
                        <div style={css(`height:100%;width:${b?.pct ?? ""}%;background:${b?.color ?? ""};border-radius:9999px`)} />
                      </div>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
              <div style={{ padding: "13px 14px", borderBottom: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.ratios}
                </h3>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {list(V.ratios).map((r: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ flex: "1", minWidth: "0" }}>
                        <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                          {r?.label}
                        </p>
                        <p style={{ margin: "2px 0 0", fontSize: "11px", color: "var(--text-muted)", textWrap: "pretty" }}>
                          {r?.hint}
                        </p>
                      </div>
                      <p dir="ltr" style={css(`margin:0;font-size:17px;font-family:var(--font-display);font-weight:900;color:${r?.color ?? ""};white-space:nowrap`)}>
                        {r?.value}
                      </p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
              <div style={{ padding: "13px 14px", borderBottom: "1px solid var(--border-default)" }}>
                <h3 style={{ margin: "0", fontSize: "14px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.compliance}
                </h3>
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {list(V.compliance).map((cp: any, $index: number) => (
                  <React.Fragment key={$index}>
                    <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", gap: "10px" }}>
                      <Icon name={cp?.icon} size="17" style={css(`color:${cp?.color ?? ""};flex-shrink:0`)} />
                      <p style={{ margin: "0", flex: "1", minWidth: "0", fontSize: "13px", color: "var(--text-heading)", textWrap: "pretty" }}>
                        {cp?.label}
                      </p>
                      <span style={css(`font-size:11px;font-weight:600;color:${cp?.color ?? ""};white-space:nowrap`)}>
                        {cp?.status}
                      </span>
                    </div>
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

export default withScreenRuntime(FinancialStatementsMobile);
