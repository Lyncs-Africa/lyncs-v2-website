const RAW_BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://staging.lyncs.africa";

export const API_ORIGIN = RAW_BASE_URL.replace(/\/+$/, "").replace(/\/api$/, "");
export const PUBLIC_DETTY_BASE = "/api/enterprise/detty-december";
export const STAFF_DETTY_BASE = "/api/enterprise/staff/detty-december";

export const DETTY_ERROR_CODES = {
  DISABLED: "DETTY_DISABLED",
  PHONE_REQUIRED: "DETTY_PHONE_REQUIRED",
  BANK_TRANSFER_ONLY: "DETTY_BANK_TRANSFER_ONLY",
  BOOKINGS_CLOSED: "DETTY_BOOKINGS_CLOSED",
  PAYMENT_UNCONFIRMED: "DETTY_PAYMENT_UNCONFIRMED",
} as const;

export function formatKobo(kobo: number | string | null | undefined): string {
  const naira = Number(kobo ?? 0) / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: naira % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function nairaToKobo(naira: number | string): number {
  return Math.round(Number(naira || 0) * 100);
}

export function isoToLagosDate(iso?: string | null): string {
  if (!iso) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Lagos",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(iso));
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return "";
  }
}

export function formatLagosDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-NG", {
      timeZone: "Africa/Lagos",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export function formatLagosTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-NG", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export function isEventDateCutoffPassed(eventDate?: {
  cutoffProcessedAt?: string | null;
  cutoffAt?: string | null;
  startsAt?: string | null;
} | null): boolean {
  if (!eventDate) return false;
  if (eventDate.cutoffProcessedAt) return true;
  if (eventDate.cutoffAt) return Date.now() >= new Date(eventDate.cutoffAt).getTime();
  if (eventDate.startsAt) {
    return Date.now() >= new Date(eventDate.startsAt).getTime() - 24 * 60 * 60 * 1000;
  }
  return false;
}

export function isSplitPayWindowClosed(startsAtList: (string | null | undefined)[]): boolean {
  const validMs = startsAtList
    .filter(Boolean)
    .map((iso) => new Date(iso as string).getTime())
    .filter((ms) => !Number.isNaN(ms));
  if (validMs.length === 0) return false;
  return Date.now() >= Math.min(...validMs) - 36 * 60 * 60 * 1000;
}

export function isValidNigerianAccountNumber(val?: string | null): boolean {
  return /^\d{10}$/.test(String(val || "").trim());
}

export function generateIdempotencyKey(prefix = "detty-web"): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${rand}`.slice(0, 100);
}

export function computeCancellationPreviewKobo(booking: any) {
  if (!booking) {
    return { feePercent: 0, paidKobo: 0, feeKobo: 0, quotaRefundKobo: 0, cashRefundKobo: 0, cancelsMandate: false };
  }
  const fareKobo = Math.max(0, Number(booking.fareKobo ?? 0));
  const quotaUsedKobo = Math.max(0, Number(booking.quotaUsedKobo ?? booking.companyShareKobo ?? 0));
  const isOuting = Boolean(booking.isCompanyOuting || booking.claimId || booking.outingId);
  if (isOuting) {
    return { feePercent: 0, paidKobo: 0, feeKobo: 0, quotaRefundKobo: 0, cashRefundKobo: 0, cancelsMandate: false };
  }
  const remainingKobo = Math.max(0, Number(booking.remainingBalanceKobo ?? 0));
  const paidKobo =
    booking.amountPaidKobo !== undefined && booking.amountPaidKobo !== null
      ? Math.max(0, Number(booking.amountPaidKobo))
      : Math.max(0, fareKobo - remainingKobo);
  const isSplit = booking.paymentType === "split_pay";
  const feePercent = isSplit ? 30 : 20;
  const feeBase = isSplit ? paidKobo : fareKobo;
  const feeKobo = Math.round((feeBase * feePercent) / 100);
  const netRefundKobo = Math.max(0, paidKobo - feeKobo);
  const quotaRefundKobo = Math.min(quotaUsedKobo, netRefundKobo);
  const cashRefundKobo = Math.max(0, netRefundKobo - quotaRefundKobo);
  return { feePercent, paidKobo, feeKobo, quotaRefundKobo, cashRefundKobo, cancelsMandate: isSplit };
}

export class DettyApiError extends Error {
  status: number;
  code: string | null;
  body: any;
  constructor(message: string, status: number, code: string | null, body: any) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

async function dettyFetch(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: any;
    isFormData?: boolean;
  } = {}
) {
  const headers: Record<string, string> = {};
  if (!options.isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  const res = await fetch(`${API_ORIGIN}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body
      ? options.isFormData
        ? options.body
        : JSON.stringify(options.body)
      : undefined,
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || json?.success === false) {
    throw new DettyApiError(
      json?.message || json?.error?.message || `Request failed (${res.status})`,
      res.status,
      json?.code || json?.error?.code || null,
      json
    );
  }
  return json;
}

// Public browse
export const fetchPublishedEvents = (
  params?: { search?: string; categoryId?: string; page?: number; limit?: number },
  token?: string | null
) => {
  const qs = new URLSearchParams({
    page: String(params?.page ?? 1),
    limit: String(params?.limit ?? 50),
  });
  if (params?.search) qs.set("search", params.search);
  if (params?.categoryId) qs.set("categoryId", params.categoryId);
  return dettyFetch(`${PUBLIC_DETTY_BASE}/events?${qs.toString()}`, { token });
};

export const fetchPublishedEventById = (eventId: string | number, token?: string | null) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/events/${eventId}`, { token });

export const fetchEventCategories = () => dettyFetch(`${PUBLIC_DETTY_BASE}/categories`);

export const fetchPublicGroupDetails = (groupCode: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/groups/${encodeURIComponent(groupCode)}`);

export const fetchFlutterwaveBanks = (token?: string | null) =>
  dettyFetch(`/api/enterprise/payment/flutterwave/banks`, { token });

export const verifyFlutterwaveAccount = (
  payload: { account_number: string; account_bank: string },
  token?: string | null
) =>
  dettyFetch(`/api/enterprise/payment/flutterwave/verify-account`, {
    method: "POST",
    token,
    body: payload,
  });

// Feature 1: Google Sign-In + First-Time Phone OTP
export const signInWithGoogle = (payload: { idToken: string; redirectPath?: string }) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/auth/google`, { method: "POST", body: payload });

export const fetchDettyMe = (token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/me`, { token });

export const sendPhoneOtp = (phone: string, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/phone/send-otp`, {
    method: "POST",
    token,
    body: { phone },
  });

export const verifyPhoneOtp = (phone: string, otp: string, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/phone/verify-otp`, {
    method: "POST",
    token,
    body: { phone, otp },
  });

export const saveRefundAccount = (
  payload: { bankName: string; bankCode?: string; accountNumber: string; accountName: string },
  token: string
) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/profile/refund-account`, {
    method: "PUT",
    token,
    body: payload,
  });

// Features 3 & 4: Unified Route Checkout & Virtual Account Status
export const createDettyCheckout = (payload: any, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/checkouts`, {
    method: "POST",
    token,
    body: {
      ...payload,
      source: "bank_transfer",
      idempotencyKey: payload.idempotencyKey || generateIdempotencyKey("detty-web"),
    },
  });

export const fetchCheckoutStatus = (checkoutId: string | number, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/checkouts/${checkoutId}/status`, { token });

// Feature 5: Non-Client Verification & Salary-Day Mandate
export const submitSplitVerification = (formData: FormData, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/split-pay/verification`, {
    method: "POST",
    token,
    body: formData,
    isFormData: true,
  });

export const fetchMySplitVerification = (token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/split-pay/verification/me`, { token });

export const initSplitMandate = (payload: any, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/split-pay/mandate/init`, {
    method: "POST",
    token,
    body: payload,
  });

// Feature 7: My Trips & Self-Service Cancellations
export const fetchMyBookings = (token: string, status = "all") => {
  const qs = new URLSearchParams({ limit: "50" });
  if (status && status !== "all") qs.set("status", status);
  return dettyFetch(`${STAFF_DETTY_BASE}/bookings?${qs.toString()}`, { token });
};

export const fetchCancelPreview = (bookingId: string | number, token: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/bookings/${bookingId}/cancel-preview`, { token });

export const cancelMyBooking = (bookingId: string | number, token: string, reason?: string) =>
  dettyFetch(`${PUBLIC_DETTY_BASE}/bookings/${bookingId}/cancel`, {
    method: "POST",
    token,
    body: reason ? { reason } : {},
  });
