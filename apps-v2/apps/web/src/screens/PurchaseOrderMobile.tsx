/**
 * PurchaseOrderMobile — GENERATED from project/PurchaseOrder.Mobile.dc.html by tools/dc2tsx.mjs.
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

class PurchaseOrderMobile extends DCLogic<Props, any> {
  static defaultProps = {
    "theme": "light",
    "lang": "en"
  };

  state={dark:null,lang:null,AR:{}};
  componentDidMount(){import("@/dc/gms").then(m=>this.setState({AR:m.AR}));}
  renderVals(){
    const dark=this.state.dark??((localStorage.getItem("salis-theme")??this.props.theme)==="dark");
    const lang=this.state.lang??(localStorage.getItem("salis-lang")??this.props.lang??"en");
    const rtl=lang==="ar",AR=this.state.AR,t=s=>rtl?(AR[s]||s):s;
    const pill=(bg,fg)=>"font-size:10px;font-weight:600;padding:1px 6px;border-radius:9999px;background:"+bg+";color:"+fg;
    const orderRows=[
      {name:t("Brake Pads (Front)"),sku:"BP-FR-220",stock:"18",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"50",total:"SAR 1,400"},
      {name:t("Spark Plug Set"),sku:"SP-SET-04",stock:"12",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"40",total:"SAR 1,280"},
      {name:t("Air Filter (Universal)"),sku:"AF-UN-002",stock:"96",stockStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),orderQty:"30",total:"SAR 540"},
      {name:t("Oil Filter (Toyota)"),sku:"OF-TY-118",stock:"142",stockStyle:pill("rgba(10,94,215,.1)","#0A5ED7"),orderQty:"60",total:"SAR 720"},
      {name:t("Power Steering")+" Fluid",sku:"PS-FL-009",stock:"8",stockStyle:pill("rgba(249,115,22,.12)","#F97316"),orderQty:"30",total:"SAR 890"}
    ];
    return{rootClass:dark?"dark":"",dir:rtl?"rtl":"ltr",themeIcon:dark?"Sun":"Moon",backChev:rtl?"ChevronRight":"ChevronLeft",
      toggleTheme:()=>{localStorage.setItem("salis-theme",dark?"light":"dark");this.setState({dark:!dark});},
      toggleLang:()=>{const l=rtl?"en":"ar";localStorage.setItem("salis-lang",l);this.setState({lang:l});},
      orderRows,supplierName:rtl?"شركة قطع الغيار المتحدة":"United Auto Parts Co.",contactPerson:rtl?"فهد القحطاني":"Fahad Al-Qahtani",
      reorderAlert:"3 "+t("items below reorder level"),
      t:{createPO:t("Create Purchase Order"),supplier:t("Supplier"),orderDate:t("Order Date"),expectedDelivery:t("Expected Delivery"),
        orderItems:t("Order Items"),add:t("Add"),order:rtl?"طلب":"Qty",subtotal:t("Subtotal"),vat:t("VAT (15%)"),total:t("Grand Total"),
        saveDraft:t("Save Draft"),placeOrder:t("Place Order")}};
  }

  render() {
    const V: any = vals(this);
    return (
      <>
      <div dir={V.dir} data-screen-label="PO-Mobile" className={V.rootClass} style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bg-page)", fontFamily: "var(--font-ui,'Inter',sans-serif)" }}>
        <div style={{ padding: "14px 16px", display: "flex", alignItems: "center", gap: "10px", borderBottom: "1px solid var(--border-default)", background: "var(--surface-sidebar)" }}>
          <a href={"/inventory"} style={{ display: "flex", color: "var(--text-muted)" }}>
            <Icon name={V.backChev} size="20" />
          </a>
          <div style={{ flex: "1" }}>
            <h1 style={{ margin: "0", fontSize: "17px", fontFamily: "var(--font-display)", fontWeight: "800", color: "var(--text-heading)" }}>
              {V.t?.createPO}
            </h1>
            <p dir="ltr" style={{ margin: "0", fontSize: "11px", color: "var(--text-muted)" }}>
              <span dir="ltr">
                PO-2026-0087
              </span>
            </p>
          </div>
          <button onClick={V.toggleTheme} style={{ width: "32px", height: "32px", borderRadius: "8px", border: "none", background: "none", cursor: "pointer", color: "var(--text-muted)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name={V.themeIcon} size="16" />
          </button>
        </div>
        <div style={{ flex: "1", overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "14px", animation: "fadeUp .3s ease", WebkitOverflowScrolling: "touch" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 14px", borderRadius: "10px", background: "rgba(249,115,22,.08)", border: "1px solid rgba(249,115,22,.15)" }}>
            <Icon name="AlertTriangle" size="14" style={{ color: "#F97316" }} />
            <span style={{ fontFamily: "var(--font-action)", fontSize: "12px", fontWeight: "600", color: "#F97316" }}>
              {V.reorderAlert}
            </span>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Icon name="Building2" size="14" style={{ color: "var(--salis-blue)" }} />
              <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                {V.t?.supplier}
              </h3>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
              <span style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(10,94,215,.1)", color: "var(--salis-blue)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: "0" }}>
                <Icon name="Building2" size="14" />
              </span>
              <div>
                <p style={{ margin: "0", fontSize: "13px", fontWeight: "600", color: "var(--text-heading)" }}>
                  {V.supplierName}
                </p>
                <p style={{ margin: "1px 0 0", fontSize: "11px", color: "var(--text-muted)" }}>
                  {V.contactPerson}
                </p>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div style={{ padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.orderDate}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                  Jul 22, 2026
                </p>
              </div>
              <div style={{ padding: "8px", borderRadius: "8px", background: "var(--surface-inset)", border: "1px solid var(--border-default)" }}>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {V.t?.expectedDelivery}
                </span>
                <p style={{ margin: "2px 0 0", fontSize: "12px", fontWeight: "500", color: "var(--text-body)" }}>
                  Jul 29, 2026
                </p>
              </div>
            </div>
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Icon name="Package" size="14" style={{ color: "var(--salis-blue)" }} />
                <h3 style={{ margin: "0", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                  {V.t?.orderItems}
                </h3>
              </div>
              <button style={{ height: "28px", padding: "0 10px", borderRadius: "6px", border: "1px solid var(--salis-blue)", background: "none", color: "var(--salis-blue)", fontFamily: "var(--font-action)", fontSize: "11px", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "3px" }}>
                <Icon name="Plus" size="11" />
                {V.t?.add}
              </button>
            </div>
            {list(V.orderRows).map((r: any, $index: number) => (
              <React.Fragment key={$index}>
                <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "13px", fontWeight: "500", color: "var(--text-body)" }}>
                      {r?.name}
                    </span>
                    <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: "700", color: "var(--text-heading)" }}>
                      {r?.total}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11px", color: "var(--text-muted)" }}>
                    <span dir="ltr">
                      {r?.sku}
                    </span>
                    <span>
                      ·
                    </span>
                    <span style={css(r?.stockStyle)}>
                      {r?.stock}
                    </span>
                    <span>
                      ·
                    </span>
                    <span>
                      {V.t?.order}
                      {": "}
                      <span style={{ color: "var(--salis-blue)", fontWeight: "600" }}>
                        {r?.orderQty}
                      </span>
                    </span>
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div style={{ background: "var(--surface-card)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
              <span>
                {V.t?.subtotal}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 4,830
              </span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", color: "var(--text-body)" }}>
              <span>
                {V.t?.vat}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)", fontWeight: "600" }}>
                SAR 724.50
              </span>
            </div>
            <div style={{ height: "1px", background: "var(--border-default)" }} />
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", fontWeight: "800", color: "var(--text-heading)" }}>
              <span>
                {V.t?.total}
              </span>
              <span dir="ltr" style={{ fontFamily: "var(--font-mono)" }}>
                SAR 5,554.50
              </span>
            </div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button style={{ flex: "1", height: "50px", border: "1.5px solid var(--border-strong)", borderRadius: "8px", background: "none", color: "var(--text-body)", fontFamily: "var(--font-action)", fontWeight: "500", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Save" size="15" />
              {V.t?.saveDraft}
            </button>
            <button style={{ flex: "1", height: "50px", border: "none", borderRadius: "8px", background: "var(--salis-gradient)", color: "#fff", fontFamily: "var(--font-action)", fontWeight: "600", fontSize: "14px", cursor: "pointer", boxShadow: "0 4px 12px rgba(10,94,215,.25)", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <Icon name="Send" size="15" />
              {V.t?.placeOrder}
            </button>
          </div>
        </div>
      </div>
      </>
    );
  }
}

export default withScreenRuntime(PurchaseOrderMobile);
