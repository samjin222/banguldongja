import crypto from "crypto";

export const PAYMENT_ID_PREFIX = "bangul" as const;

// bangul_<unix_ms>_<hex>
export const PAYMENT_ID_REGEX = /^bangul_[0-9]+_[a-f0-9]+$/;

export function generatePaymentId(): string {
  return `${PAYMENT_ID_PREFIX}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
}
