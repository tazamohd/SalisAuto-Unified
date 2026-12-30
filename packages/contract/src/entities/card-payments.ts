/** Card payments staff have to act on (`GET /gateway-payments/attention`):
 *  money the gateway took that no invoice accepted, and refunds not settled.
 *  Money is integer halalas. */

export interface CardRefundAttention {
  _id: string
  gatewayPaymentId: string
  amountHalalas: number
  /** `processing`: the gateway never answered. `refunded`: it went back and
   *  the credit note's refund is not in the books yet. */
  status: 'processing' | 'refunded'
  creditNote: boolean
  createdAt: string
}

export interface UnappliedCardPayment {
  _id: string
  invoiceId: string
  invoiceCode: string
  customerName: string
  /** What the checkout asked for. */
  amountHalalas: number
  /** What the gateway took. */
  capturedHalalas: number | null
  currency: string
  failureReason: string | null
  createdAt: string
  mock: boolean
  /** A refund of this money that is not settled; it cannot be applied. */
  refund: CardRefundAttention | null
}

/** A card charge closed without the gateway ever answering: the card may have
 *  been charged. Staff check the gateway's dashboard. */
export interface UnconfirmedCardCharge {
  _id: string
  invoiceId: string
  invoiceCode: string
  customerName: string
  amountHalalas: number
  currency: string
  createdAt: string
  mock: boolean
}

export interface CardPaymentsAttentionResponse {
  /** False with no gateway configured: nothing can be refunded from here. */
  available: boolean
  payments: UnappliedCardPayment[]
  refunds: CardRefundAttention[]
  unconfirmed: UnconfirmedCardCharge[]
}
