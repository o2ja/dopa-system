export type Station = "coffee" | "kitchen" | "pizza";
export type PrintStation = Station | "cashier";
export type PrintJobType = "ticket" | "receipt" | "open_drawer" | "z_report";
export type PrintJobStatus = "pending" | "printed" | "failed";
export type OrderSource = "pos" | "qr" | "pickup";
export type OrderStatus =
  | "pending_payment"
  | "pending_verification"
  | "received"
  | "preparing"
  | "ready"
  | "completed"
  | "rejected"
  | "cancelled"
  | "voided";
export type PaymentMethod = "cash" | "cliq" | "card";

/** Website ordering switches live per branch in the DB (Admin > Branches & settings); this is the default paused banner. */
export const ORDERING_PAUSED_TEXT = "Online ordering is currently paused — please order in-store";
export type PaymentStatus = "unpaid" | "pending_verification" | "paid" | "rejected";

/** Local OCR pre-check of a CliQ receipt. Advisory only: the cashier still decides. */
export interface ReceiptVerification {
  status: "verified" | "warning" | "failed";
  checks: {
    isCompleted: boolean;
    isPreConfirmScreen: boolean;
    amountMatched: boolean;
    extractedAmount: number | null; // JOD
    aliasMatched: boolean;
    isDuplicate: boolean;
  };
  reasons: string[];
  rawSnippet: string;
}
export type CategoryKind = "coffee" | "restaurant";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Awaiting payment",
  pending_verification: "Checking CliQ transfer",
  received: "Received",
  preparing: "Preparing",
  ready: "Ready",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  voided: "Voided",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = { cash: "Cash", cliq: "CliQ", card: "Card" };

/** What a client sends to create an order. Prices are always recomputed on the server. */
export interface CartLineInput {
  menuItemId: string;
  variantId?: string | null;
  modifierIds?: string[];
  quantity: number;
  notes?: string;
}

export interface CreateOrderInput {
  branchId: string;
  source: OrderSource;
  paymentMethod: PaymentMethod;
  items: CartLineInput[];
  tableNumber?: number | null;
  customerName?: string;
  customerPhone?: string;
  pickupTime?: string | null; // ISO
  isInStore?: boolean; // website order from inside the shop: no pickup slot, made right away
  notes?: string;
  receiptUrl?: string | null; // required for CliQ orders from the website / QR
  shiftId?: string | null;
  clientId?: string | null; // POS offline queue id: re-sending the same one returns the existing order
  discount?: { type: "percent" | "fixed"; value: number } | null; // percent 1-100, or fils
  skipReceipt?: boolean; // tickets + drawer still print, customer receipt does not
  localPrint?: boolean; // the till prints through its own bridge; jobs are held from the polled queue meanwhile
  createdBy?: string;
  approvedBy?: string;
}

export interface OrderItemModifier {
  id: string;
  name: string;
  price: number;
}

/** JSON stored in PrintJob.payload and consumed by /print-bridge. */
export interface PrintPayload {
  title: string; // COFFEE TICKET | KITCHEN TICKET | CUSTOMER RECEIPT | OPEN DRAWER
  branchName: string;
  orderNumber?: number | string;
  source?: OrderSource;
  tableNumber?: number | null;
  customerName?: string | null;
  pickupTime?: string | null;
  isInStore?: boolean; // boxed IN-STORE on the paper
  createdAt: string;
  paymentMethod?: PaymentMethod;
  unpaid?: boolean; // printed before the money was collected (in-store / table, pay at the counter)
  notes?: string | null;
  items: {
    name: string;
    nameAr?: string; // printed instead of name when set
    variant?: string | null;
    modifiers: string[];
    quantity: number;
    notes?: string | null;
    lineTotal: number; // fils
  }[];
  subtotal?: number;
  discount?: number; // fils
  total?: number;
  reprint?: boolean;
}

/** One printed line: label, quantity column (may be empty), amount column. */
export interface ZRow {
  k: string;
  q?: string;
  v: string;
  strong?: boolean;
}

/** End-of-shift report, fully formatted on the server so the thermal print, the screen and the browser print always match. */
export interface ZReport {
  title: string;
  branchName: string;
  sections: { title: string; head?: [string, string]; rows: ZRow[] }[];
  variance: string | null; // EXACT | OVER +X.XXX | SHORT -X.XXX; null while the shift is open
  notes: string | null;
}

/** PrintJob.payload of a z_report job. */
export interface ZReportPayload extends ZReport {
  createdAt: string;
  reprint: boolean;
  sign: string[];
  lines: [string, string][]; // flat copy for bridges older than version 2
}

export type Role = "SUPER_ADMIN" | "BRANCH_ADMIN" | "CASHIER";
export const ROLES: readonly Role[] = ["SUPER_ADMIN", "BRANCH_ADMIN", "CASHIER"];