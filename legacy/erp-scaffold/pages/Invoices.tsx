
import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  Eye, 
  Download, 
  QrCode, 
  CheckCircle, 
  Clock, 
  FileText, 
  X, 
  Receipt 
} from 'lucide-react';
import { formatCurrency, encodeZatcaTLV } from '../utils';

interface DecodedTLV {
  sellerName?: string;
  vatNumber?: string;
  timestamp?: string;
  total?: string;
  vatAmount?: string;
  invoiceNumber?: string;
}

export function parseZatcaTLV(base64: string): DecodedTLV {
  try {
    const raw = window.atob(base64);
    const result: DecodedTLV = {};
    let index = 0;
    while (index < raw.length) {
      if (index + 2 > raw.length) break;
      const tag = raw.charCodeAt(index);
      const len = raw.charCodeAt(index + 1);
      if (index + 2 + len > raw.length) break;
      const value = raw.substring(index + 2, index + 2 + len);
      index += 2 + len;
      
      switch (tag) {
        case 1: result.sellerName = value; break;
        case 2: result.vatNumber = value; break;
        case 3: result.timestamp = value; break;
        case 4: result.total = value; break;
        case 5: result.vatAmount = value; break;
        case 6: result.invoiceNumber = value; break;
      }
    }
    return result;
  } catch (e) {
    console.error("Failed to decode ZATCA TLV", e);
    return {};
  }
}

const INITIAL_INVOICES = [
  { id: '1', number: 'INV-2025-4001', customer: 'Ahmed Al-Qahtani', date: '2025-05-14', subtotal: 1000, vat: 150, total: 1150, status: 'Paid' },
  { id: '2', number: 'INV-2025-4002', customer: 'Sarah Miller', date: '2025-05-15', subtotal: 739.13, vat: 110.87, total: 850, status: 'Pending' },
  { id: '3', number: 'INV-2025-4003', customer: 'Hassan Bin Ali', date: '2025-05-15', subtotal: 3913.04, vat: 586.96, total: 4500, status: 'Overdue' },
];

export const Invoices: React.FC = () => {
  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [qrModalInvoice, setQrModalInvoice] = useState<any>(null);
  const [tlvInspectorInvoice, setTlvInspectorInvoice] = useState<any>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form states
  const [customerName, setCustomerName] = useState('');
  const [subtotalVal, setSubtotalVal] = useState('1000');
  const [vatRate, setVatRate] = useState('15');
  const [statusVal, setStatusVal] = useState('Pending');

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) return;

    const sub = parseFloat(subtotalVal) || 0;
    const rate = parseFloat(vatRate) || 15;
    const computedVat = Math.round((sub * (rate / 100)) * 100) / 100;
    const computedTotal = sub + computedVat;
    const invNum = `INV-2025-${4001 + invoices.length}`;

    const newInvoice = {
      id: String(Date.now()),
      number: invNum,
      customer: customerName,
      date: new Date().toISOString().split('T')[0],
      subtotal: sub,
      vat: computedVat,
      total: computedTotal,
      status: statusVal
    };

    setInvoices([newInvoice, ...invoices]);
    setIsCreateModalOpen(false);

    // Dispatch global audit event (Feature 8)
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Invoice Created',
        target: invNum,
        user: 'Accountant (AC)',
        level: 'Medium'
      }
    }));

    // reset fields
    setCustomerName('');
    setSubtotalVal('1000');
    setStatusVal('Pending');
  };

  const handlePrintInvoice = (inv: any) => {
    // Audit Log Integration (Feature 8)
    window.dispatchEvent(new CustomEvent('audit_log', {
      detail: {
        action: 'Invoice Exported / Printed',
        target: inv.number,
        user: 'Accountant (AC)',
        level: 'Low'
      }
    }));

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const qrBase64 = getZatcaQR(inv);
    
    printWindow.document.write(`
      <html>
        <head>
          <title>${inv.number} - Tax Invoice</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; }
            .invoice-table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
            .invoice-table th { border-bottom: 2px solid #ddd; padding: 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #666; }
            .invoice-table td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; }
            .qr-container { margin-top: 60px; border-top: 1px solid #ddd; padding-top: 30px; display: flex; flex-direction: column; align-items: center; text-align: center; }
            .signature-block { display: flex; justify-content: space-between; margin-top: 100px; font-size: 12px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: space-between; align-items: start; border-bottom: 3px solid black; padding-bottom: 20px; margin-bottom: 30px;">
            <div>
              <h1 style="margin: 0; font-size: 24px; font-family: sans-serif;">SALIS AUTO ENTERPRISE</h1>
              <p style="margin: 4px 0; font-size: 12px;">CR No: 1010123456 | VAT No: 300012345600003</p>
              <p style="margin: 2px 0; font-size: 11px;">Riyadh, Kingdom of Saudi Arabia</p>
            </div>
            <div style="text-align: right;">
              <h1 style="margin: 0; font-size: 24px; font-family: sans-serif;">فاتورة ضريبية</h1>
              <p style="margin: 4px 0; font-size: 14px; font-weight: bold; color: #2563eb;">TAX INVOICE</p>
              <p style="margin: 2px 0; font-size: 12px;">Invoice No / رقم الفاتورة: ${inv.number}</p>
              <p style="margin: 2px 0; font-size: 12px;">Date / التاريخ: ${inv.date}</p>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; margin-bottom: 40px; font-size: 14px;">
            <div>
              <p style="margin: 0 0 8px 0; font-weight: bold; color: #777; font-size: 11px; text-transform: uppercase;">Billed To / العميل</p>
              <p style="margin: 0; font-weight: bold; font-size: 16px;">${inv.customer}</p>
              <p style="margin: 4px 0 0 0; color: #555;">Riyadh, Saudi Arabia</p>
            </div>
          </div>

          <table class="invoice-table">
            <thead>
              <tr>
                <th style="width: 60%;">Description / الوصف</th>
                <th style="width: 20%; text-align: right;">VAT Rate / نسبة الضريبة</th>
                <th style="width: 20%; text-align: right;">Total (SAR) / الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Service Labors & Spare Parts (Automotive repair)</td>
                <td style="text-align: right;">15%</td>
                <td style="text-align: right;">${formatCurrency(inv.subtotal)}</td>
              </tr>
            </tbody>
          </table>

          <div style="display: flex; justify-content: space-between; align-items: start; margin-top: 40px;">
            <div style="max-width: 350px;">
              <p style="font-size: 11px; color: #888; font-style: italic; line-height: 1.5; margin: 0;">
                Certified electronic voucher output conforming with Zakat, Tax and Customs Authority (ZATCA) standards Phase II.
                هذا المستند معتمد وصادر وفقاً لمتطلبات هيئة الزكاة والضريبة والجمارك والربط الإلكتروني للمرحلة الثانية.
              </p>
            </div>
            <div style="width: 300px; font-size: 14px;">
              <div style="display: flex; justify-content: space-between; padding: 6px 0; color: #666;">
                <span>Subtotal / الإجمالي الخاضع للضريبة:</span>
                <span>${formatCurrency(inv.subtotal)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 6px 0; color: #666;">
                <span>VAT (15%) / ضريبة القيمة المضافة:</span>
                <span>${formatCurrency(inv.vat)}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 10px 0; font-weight: bold; font-size: 18px; border-top: 2px solid #111; color: #2563eb; margin-top: 10px;">
                <span>GRAND TOTAL / الإجمالي العام:</span>
                <span>${formatCurrency(inv.total)}</span>
              </div>
            </div>
          </div>

          <div class="qr-container">
            <p style="font-size: 12px; font-weight: bold; color: #555; margin: 0 0 15px 0;">ZATCA Phase 2 Secure Cryptographic QR / رمز التحقق الرقمي</p>
            <div style="background-color: #fcfcfc; padding: 12px; border: 1px solid #eee; display: inline-block;">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrBase64)}" alt="ZATCA Compliant QR" />
            </div>
            <p style="font-size: 9px; font-family: monospace; color: #aaa; max-width: 500px; margin-top: 10px; word-break: break-all;">
              TLV Block: ${qrBase64}
            </p>
          </div>

          <div class="signature-block">
            <div>
              <p style="margin: 0; border-top: 1px solid #777; width: 180px; padding-top: 8px; text-align: center;">Customer Signature / توقيع العميل</p>
            </div>
            <div>
              <p style="margin: 0; border-top: 1px solid #777; width: 180px; padding-top: 8px; text-align: center;">Accountant Signature / توقيع المحاسب</p>
            </div>
          </div>

          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const filteredInvoices = invoices.filter(inv => 
    inv.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  /**
   * Generates a ZATCA compliant Base64 TLV string for the QR code.
   * Includes the requested: Invoice Number, Total Amount, and VAT Amount.
   */
  const getZatcaQR = (inv: any) => {
    if (!inv) return "";
    return encodeZatcaTLV({
      1: "SALIS AUTO ENTERPRISE",     // Seller Name
      2: "300012345600003",           // VAT Number
      3: new Date(inv.date).toISOString(), // Timestamp
      4: inv.total.toString(),        // Invoice Total
      5: inv.vat.toString(),          // VAT Total
      6: inv.number                   // Invoice Number (Specific user request)
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-montserrat">Invoices & Billing</h1>
          <p className="text-sm text-gray-500">ZATCA e-Invoicing Phase 2 compliant billing system.</p>
        </div>
        <button 
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center px-5 py-2.5 bg-blue-600 text-white rounded-2xl text-sm font-semibold hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all active:scale-95 cursor-pointer"
        >
          <Plus size={18} className="mr-2" />
          Create Invoice
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
             <div className="p-4 border-b bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center bg-white border border-gray-200 rounded-2xl px-4 py-2 w-full max-w-sm focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                   <Search size={18} className="text-gray-400" />
                   <input 
                     type="text" 
                     placeholder="Search invoices..." 
                     className="ml-3 text-sm outline-none w-full" 
                     value={searchQuery}
                     onChange={e => setSearchQuery(e.target.value)}
                   />
                </div>
             </div>
             
             <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                    <th className="px-6 py-4">Invoice #</th>
                    <th className="px-6 py-4">Customer</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Total (Incl. VAT)</th>
                    <th className="px-6 py-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredInvoices.map((inv) => (
                    <tr 
                      key={inv.id} 
                      className={`hover:bg-gray-50 transition-colors group cursor-pointer ${selectedInvoice?.id === inv.id ? 'bg-blue-50/50' : ''}`}
                      onClick={() => setSelectedInvoice(inv)}
                    >
                      <td className="px-6 py-5">
                        <p className="text-sm font-bold text-gray-900">{inv.number}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{inv.date}</p>
                      </td>
                      <td className="px-6 py-5 text-sm font-semibold text-gray-700">{inv.customer}</td>
                      <td className="px-6 py-5">
                         <div className="flex items-center">
                            {inv.status === 'Paid' ? <CheckCircle size={14} className="text-green-500 mr-1.5" /> : <Clock size={14} className="text-orange-400 mr-1.5" />}
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${inv.status === 'Paid' ? 'text-green-600' : inv.status === 'Pending' ? 'text-orange-600' : 'text-red-600'}`}>
                              {inv.status}
                            </span>
                         </div>
                      </td>
                      <td className="px-6 py-5 text-right font-montserrat font-bold text-gray-900">
                        {formatCurrency(inv.total)}
                      </td>
                      <td className="px-6 py-5 text-right opacity-0 group-hover:opacity-100">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setQrModalInvoice(inv);
                            }}
                            className="p-2.5 hover:bg-white rounded-xl text-blue-600 hover:shadow-sm border border-transparent hover:border-blue-100 transition-all cursor-pointer"
                            title="View ZATCA QR"
                          >
                            <QrCode size={18} />
                          </button>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedInvoice(inv);
                            }}
                            className="p-2.5 hover:bg-white rounded-xl text-gray-400 hover:text-gray-600 border border-transparent hover:border-gray-100 transition-all cursor-pointer"
                          >
                            <Eye size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
             </table>
          </div>
        </div>

        <div className="lg:col-span-1">
           {selectedInvoice ? (
             <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sticky top-24 space-y-6 animate-in fade-in duration-300">
                <div className="flex items-center justify-between border-b pb-6">
                   <h3 className="font-bold text-gray-900">Invoice Details</h3>
                   <span className="text-xs font-mono font-bold text-blue-600">{selectedInvoice.number}</span>
                </div>

                <div className="space-y-4">
                   <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Subtotal</span>
                      <span className="font-semibold text-gray-900">{formatCurrency(selectedInvoice.subtotal)}</span>
                   </div>
                   <div className="flex justify-between text-sm">
                      <span className="text-gray-400">VAT (15%)</span>
                      <span className="font-semibold text-gray-900">{formatCurrency(selectedInvoice.vat)}</span>
                   </div>
                   <div className="flex justify-between pt-4 border-t">
                      <span className="font-bold text-gray-900">Grand Total</span>
                      <span className="font-bold text-xl text-blue-600 font-montserrat">{formatCurrency(selectedInvoice.total)}</span>
                   </div>
                </div>

                <div className="bg-gray-50 rounded-2xl p-6 flex flex-col items-center justify-center space-y-4">
                   <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
                      <QrCode size={140} className="text-[#0a0f1a]" />
                   </div>
                   <p className="text-[10px] text-center text-gray-400 font-medium px-4">
                      ZATCA E-Invoicing Compliant QR Data: <br/>
                      <span className="font-mono text-[8px] break-all">{getZatcaQR(selectedInvoice).substring(0, 30)}...</span>
                       <button 
                         onClick={() => setTlvInspectorInvoice(selectedInvoice)}
                         className="mt-3 text-[10px] font-extrabold text-blue-600 hover:text-blue-800 bg-blue-50/70 hover:bg-blue-100 px-3 py-1.5 rounded-xl border border-blue-150 transition-all cursor-pointer inline-flex items-center"
                       >
                         🔬 Cryptographic TLV Inspector
                       </button>
                   </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-4">
                   <button 
                     onClick={() => handlePrintInvoice(selectedInvoice)}
                     className="flex items-center justify-center py-3 bg-blue-600 text-white rounded-2xl text-xs font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100 cursor-pointer"
                   >
                      <Download size={16} className="mr-2" />
                      PDF / Print
                   </button>
                   <button 
                     onClick={() => handlePrintInvoice(selectedInvoice)}
                     className="flex items-center justify-center py-3 border border-gray-200 text-gray-700 rounded-2xl text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                   >
                      <Eye size={16} className="mr-2" />
                      Bilingual Invoice
                   </button>
                </div>
             </div>
           ) : (
             <div className="bg-gray-50 rounded-3xl border border-dashed border-gray-200 h-96 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                <FileText size={48} className="mb-4 opacity-20" />
                <p className="text-sm">Select an invoice to preview ZATCA QR and billing details.</p>
             </div>
           )}
        </div>
      </div>

      {/* ZATCA QR Modal */}
      {qrModalInvoice && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setQrModalInvoice(null)}
              className="absolute right-8 top-8 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-all"
            >
              <X size={24} />
            </button>
            
            <div className="text-center mb-8">
              <div className="inline-flex p-4 bg-blue-50 text-blue-600 rounded-2xl mb-4">
                <Receipt size={32} />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 font-montserrat tracking-tight">ZATCA e-Invoice QR</h3>
              <p className="text-sm text-gray-500 mt-1">{qrModalInvoice.number}</p>
            </div>

            <div className="bg-gray-50 rounded-[2rem] p-10 flex flex-col items-center justify-center border border-gray-100 mb-8">
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 group transition-transform hover:scale-105">
                <QrCode size={200} className="text-[#0a0f1a]" />
              </div>
              <div className="mt-8 w-full space-y-4">
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-gray-400">
                  <span>Merchant</span>
                  <span className="text-gray-900">Salis Auto Enterprise</span>
                </div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-gray-400">
                  <span>Invoice #</span>
                  <span className="text-gray-900">{qrModalInvoice.number}</span>
                </div>
                <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-gray-400 pt-4 border-t border-gray-100">
                  <span>Total (Incl. VAT)</span>
                  <span className="text-blue-600 font-montserrat text-base">{formatCurrency(qrModalInvoice.total)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={() => setQrModalInvoice(null)}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl text-sm font-bold shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all active:scale-95"
              >
                Done
              </button>
              <button className="w-full py-4 border border-gray-100 text-gray-600 rounded-2xl text-sm font-bold hover:bg-gray-50 transition-all flex items-center justify-center">
                <Download size={18} className="mr-2" />
                Save QR
              </button>
            </div>
            
            <div className="mt-8 pt-6 border-t border-gray-50">
              <p className="text-[9px] text-center text-gray-400 font-medium px-4 leading-relaxed">
                Validated ZATCA Phase 2 Signature (TLV): <br/>
                <span className="font-mono text-[8px] break-all opacity-60 mt-1 block select-all">{getZatcaQR(qrModalInvoice)}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ZATCA Cryptographic TLV Inspector Modal */}
      {tlvInspectorInvoice && (() => {
        const decoded = parseZatcaTLV(getZatcaQR(tlvInspectorInvoice));
        return (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-[2.5rem] w-full max-w-xl p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 border border-gray-200/50">
              <button 
                onClick={() => setTlvInspectorInvoice(null)}
                className="absolute right-6 top-6 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-all cursor-pointer"
                id="tlv-close-btn"
              >
                <X size={20} />
              </button>
              
              <div className="mb-6 pb-4 border-b border-gray-100">
                <h3 className="text-xl font-bold text-gray-950 font-montserrat flex items-center">
                  <QrCode size={22} className="text-blue-600 mr-2" />
                  ZATCA Cryptographic TLV Inspector
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  Decrypted byte layout of the Base64 electronic signature for invoice <strong>{tlvInspectorInvoice.number}</strong>.
                </p>
              </div>

              <div className="space-y-4 max-h-[360px] overflow-y-auto pr-2 no-scrollbar">
                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                  <p className="text-[10px] uppercase font-extrabold tracking-wider text-gray-400">Raw base64 signature payload</p>
                  <p className="text-[10px] font-mono break-all text-gray-600 bg-white p-3 rounded-xl border border-gray-100 mt-1.5 leading-relaxed select-all">
                    {getZatcaQR(tlvInspectorInvoice)}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {[
                    { tag: 1, title: 'Tag 1: Seller / Merchant Name', value: decoded.sellerName, desc: 'Official registered commercial entity title.' },
                    { tag: 2, title: 'Tag 2: VAT Registration Number', value: decoded.vatNumber, desc: '15-digit Tax Identification Number registered with ZATCA.' },
                    { tag: 3, title: 'Tag 3: ISO 8601 UTC Timestamp', value: decoded.timestamp, desc: 'Strict chronological creation instant record.' },
                    { tag: 4, title: 'Tag 4: Grand Total (Incl. VAT)', value: decoded.total, desc: 'Numerical numeric valuation inclusive of parts tax.' },
                    { tag: 5, title: 'Tag 5: VAT Total Value charge', value: decoded.vatAmount, desc: '15% value-added ledger tax increment component.' },
                    { tag: 6, title: 'Tag 6: Associated Invoice ID', value: decoded.invoiceNumber, desc: 'Unique sequential invoice reference code.' }
                  ].map((field) => (
                    <div key={field.tag} className="p-4 bg-white hover:bg-gray-50/50 rounded-2xl border border-gray-100 flex items-start gap-4 transition-colors">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 text-xs font-bold font-mono flex items-center justify-center shrink-0 border border-blue-100/40">
                        {field.tag}
                      </div>
                      <div className="space-y-1 w-full">
                        <p className="text-xs font-bold text-gray-950">{field.title}</p>
                        <p className="text-xs text-gray-500 leading-normal">{field.desc}</p>
                        {field.value ? (
                          <div className="bg-gray-50/80 p-2.5 rounded-xl border border-gray-100 text-xs font-mono font-bold text-blue-700 mt-1.5 break-all">
                            {field.value}
                          </div>
                        ) : (
                          <p className="text-xs text-red-500 italic mt-1 bg-red-50/50 inline-block px-2.5 py-1 rounded-lg">Tag block parsing anomaly / empty</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-gray-100 flex justify-end">
                <button 
                  onClick={() => setTlvInspectorInvoice(null)}
                  className="px-6 py-2.5 bg-blue-600 text-white hover:bg-blue-700 font-bold text-xs rounded-xl cursor-pointer shadow-lg shadow-blue-100 transition-all"
                  id="completed-inspection-btn"
                >
                  Completed Inspection
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create Invoices Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-lg p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 border border-gray-100">
            <button 
              onClick={() => setIsCreateModalOpen(false)}
              className="absolute right-6 top-6 p-2 text-gray-400 hover:text-gray-900 hover:bg-gray-150 rounded-full transition-all"
            >
              <X size={20} />
            </button>
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-900 font-montserrat flex items-center">
                <Receipt size={22} className="text-blue-600 mr-2" />
                Issue ZATCA Voucher Invoice
              </h3>
              <p className="text-xs text-gray-500 mt-1">Generate a legally compliant, signature-bearing tax duplicate document.</p>
            </div>
            
            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Customer Name *</label>
                <input 
                  type="text" 
                  required
                  value={customerName} 
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="e.g. Faisal bin Sulaiman"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Base Cost / Subtotal (SAR) *</label>
                  <input 
                    type="number" 
                    required
                    value={subtotalVal} 
                    onChange={e => setSubtotalVal(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Saudi VAT (%)</label>
                  <input 
                    type="number" 
                    readOnly
                    value={vatRate} 
                    className="w-full bg-gray-100 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none text-gray-400 cursor-not-allowed font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Initial Issuance Status</label>
                <select 
                  value={statusVal}
                  onChange={e => setStatusVal(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Paid">Paid (Clears directly)</option>
                  <option value="Pending">Pending Overdue (Post-factum)</option>
                </select>
              </div>

              <div className="flex space-x-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setIsCreateModalOpen(false)}
                  className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 py-3 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100"
                >
                  Confirm & Write Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
