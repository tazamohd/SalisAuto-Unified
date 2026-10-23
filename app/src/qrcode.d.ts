/** `qrcode` ships no types and only `toDataURL` is used (the gate pass QR).
 *  Declared here rather than adding `@types/qrcode`: one dependency was
 *  approved for MM-09, and this is the whole surface the app touches. */
declare module 'qrcode' {
  export interface QRCodeToDataURLOptions {
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'
    margin?: number
    width?: number
  }
  export function toDataURL(text: string, options?: QRCodeToDataURLOptions): Promise<string>
}
