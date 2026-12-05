
/**
 * Saudi ZATCA TLV (Tag-Length-Value) Encoder for QR Codes
 */
export function encodeZatcaTLV(tags: Record<number, string | number>): string {
  const buffer: number[] = [];
  
  Object.entries(tags).forEach(([tagStr, value]) => {
    const tag = parseInt(tagStr);
    const val = String(value);
    const length = new TextEncoder().encode(val).length;
    
    buffer.push(tag);
    buffer.push(length);
    const valBytes = new TextEncoder().encode(val);
    for (let i = 0; i < valBytes.length; i++) {
      buffer.push(valBytes[i]);
    }
  });
  
  const binary = String.fromCharCode(...buffer);
  return btoa(binary);
}

export const SAUDI_VAT_RATE = 0.15;

export function calculateVAT(amount: number) {
  const vatAmount = amount * SAUDI_VAT_RATE;
  return {
    subtotal: amount,
    vatAmount,
    total: amount + vatAmount
  };
}

export function formatCurrency(amount: number, currency: string = 'SAR') {
  return new Intl.NumberFormat('en-SA', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2
  }).format(amount);
}

export function generateUUID() {
  return Math.random().toString(36).substring(2, 9).toUpperCase();
}

/**
 * Fuzzy searches a list of items by matching search terms across extracted text fields.
 * Every word in the query must match at least one of the extracted item parameters.
 */
export function fuzzySearch<T>(list: T[], query: string, extractFields: (item: T) => (string | undefined | null)[]): T[] {
  if (!query.trim()) return list;
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return list;
  
  return list.filter(item => {
    const fieldsText = extractFields(item).map(f => (f || '').toLowerCase());
    return terms.every(term => 
      fieldsText.some(fieldText => fieldText.includes(term))
    );
  });
}

