/**
 * CustomerFeedback — GENERATED from project/CustomerFeedback.dc.html by tools/dc2tsx.mjs.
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

class CustomerFeedback extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{},rating:4,catRatings:{quality:5,timeliness:4,communication:4,value:3}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const r=this.state.rating;
    const labels=rtl?["ضعيف","مقبول","جيد","جيد جداً","ممتاز"]:["Poor","Fair","Good","Very Good","Excellent"];
    const stars=Array.from({length:5},(_,i)=>({select:()=>this.setState({rating:i+1}),style:i<r?"color:var(--salis-orange)":"color:var(--border-strong)"}));
    const CR=this.state.catRatings;
    const catKeys=[["quality",rtl?"جودة العمل":"Work Quality"],["timeliness",rtl?"الالتزام بالوقت":"Timeliness"],["communication",rtl?"التواصل":"Communication"],["value",rtl?"القيمة مقابل السعر":"Value for Money"]];
    const categories=catKeys.map(([key,label])=>{const val=CR[key];return{label,stars:Array.from({length:5},(_,i)=>({select:()=>this.setState(s=>({catRatings:{...s.catRatings,[key]:i+1}})),style:i<val?"color:var(--salis-orange)":"color:var(--border-strong)"}))};});
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",backChev:rtl?"ChevronRight":"ChevronLeft",stars,categories,ratingLabel:labels[r-1]||"",
      t:{feedback:rtl?"تقييم الخدمة":"Service Feedback",serviceComplete:rtl?"تمت الخدمة بنجاح":"Service Completed",
        maintenance:t("Maintenance")+" & "+t("Repair"),rateExperience:rtl?"كيف كانت تجربتك؟":"How was your experience?",
        rateCategories:rtl?"قيّم التفاصيل":"Rate the Details",additionalComments:rtl?"ملاحظات إضافية":"Additional Comments",
        commentPlaceholder:rtl?"شاركنا رأيك...":"Share your thoughts...",submitFeedback:rtl?"إرسال التقييم":"Submit Feedback"}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="Customer-Feedback" className={V.rootClass} style={{ maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/customer-portal"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)", flex: "1" }}>
            {V.t?.feedback}
          </h1>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "16px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ background: "var(--salis-gradient)", borderRadius: "14px", padding: "18px", color: "#fff", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Icon name="CheckCircle" size="18" />
              <span style={{ fontSize: "14px", fontWeight: "700" }}>
                {V.t?.serviceComplete}
              </span>
            </div>
            <p style={{ margin: "0", fontSize: "16px", fontWeight: "800" }}>
              Toyota Camry 2022
            </p>
            <div style={{ display: "flex", gap: "16px", fontSize: "12px", opacity: ".8" }}>
              <span dir="ltr">
                JC-A3F8B2C1
              </span>
              <span>
                {V.t?.maintenance}
              </span>
              <span dir="ltr">
                SAR 2,116
              </span>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "20px", textAlign: "center", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ margin: "0", fontSize: "15px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.rateExperience}
            </h3>
            <div style={{ display: "flex", justifyContent: "center", gap: "8px" }}>
              {list(V.stars).map((star: any, $index: number) => (
                <React.Fragment key={$index}>
                  <button onClick={star?.select} className={cx(undefined, pseudo("hover", "transform:scale(1.2)"))} style={css(`border:none;background:none;cursor:pointer;padding:4px;font-size:32px;transition:transform .15s ease;${star?.style ?? ""}`)}>
                    ★
                  </button>
                </React.Fragment>
              ))}
            </div>
            <p style={{ margin: "0", fontSize: "13px", color: "var(--salis-blue)", fontWeight: "600" }}>
              {V.ratingLabel}
            </p>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
              {V.t?.rateCategories}
            </h3>
            {list(V.categories).map((cat: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "8px 0", borderBottom: "1px solid var(--border-default)" }}>
                  <span style={{ flex: "1", fontSize: "13px", color: "var(--text-body)" }}>
                    {cat?.label}
                  </span>
                  <div style={{ display: "flex", gap: "3px" }}>
                    {list(cat?.stars).map((cs: any, $index: number) => (
                      <React.Fragment key={$index}>
                        <button onClick={cs?.select} style={css(`border:none;background:none;cursor:pointer;padding:0;font-size:16px;${cs?.style ?? ""}`)}>
                          ★
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <label style={{ fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "500", color: "var(--text-primary)" }}>
              {V.t?.additionalComments}
            </label>
            <textarea rows="3" placeholder={V.t?.commentPlaceholder} className={cx(undefined, pseudo("focus", "border-color:var(--ring);box-shadow:0 0 0 3px rgba(10,94,215,.15)"))} style={{ width: "100%", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--surface-inset)", padding: "10px 12px", fontFamily: "var(--font-ui)", fontSize: "13px", color: "var(--text-primary)", outline: "none", boxSizing: "border-box", resize: "none" }} />
          </div>
          <button style={{ width: "100%", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "15px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", flexShrink: "0" }}>
            <Icon name="Send" size="16" />
            {V.t?.submitFeedback}
          </button>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(CustomerFeedback);
