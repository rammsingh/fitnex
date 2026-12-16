export type TicketStatus =
  | "OPEN"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "WAITING_ON_REQUESTER"
  | "ESCALATED"
  | "RESOLVED"
  | "CLOSED";

export type TicketPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export interface SeedCategory {
  code: string;
  audience: "CUSTOMER" | "PARTNER";
  label: string;
  department: "OPERATIONS" | "FINANCE" | "TRUST_SAFETY" | "TECH" | "PARTNER_OPS";
  defaultPriority: TicketPriority;
}

export const SUPPORT_CATEGORIES_SEED: SeedCategory[] = [
  // Customer categories (14)
  { code: "LOGIN_OTP", audience: "CUSTOMER", label: "Login and OTP", department: "TECH", defaultPriority: "HIGH" },
  { code: "ACCOUNT_PROFILE", audience: "CUSTOMER", label: "Account and profile", department: "OPERATIONS", defaultPriority: "NORMAL" },
  { code: "GYM_DISCOVERY", audience: "CUSTOMER", label: "Gym discovery", department: "OPERATIONS", defaultPriority: "LOW" },
  { code: "BOOKING", audience: "CUSTOMER", label: "Booking", department: "OPERATIONS", defaultPriority: "HIGH" },
  { code: "CANCELLATION", audience: "CUSTOMER", label: "Cancellation", department: "OPERATIONS", defaultPriority: "NORMAL" },
  { code: "PAYMENT", audience: "CUSTOMER", label: "Payment", department: "FINANCE", defaultPriority: "URGENT" },
  { code: "WALLET_CREDITS", audience: "CUSTOMER", label: "Wallet and credits", department: "FINANCE", defaultPriority: "HIGH" },
  { code: "REFUND", audience: "CUSTOMER", label: "Refund", department: "FINANCE", defaultPriority: "HIGH" },
  { code: "QR_CHECKIN", audience: "CUSTOMER", label: "QR check-in", department: "TECH", defaultPriority: "URGENT" },
  { code: "REFERRAL", audience: "CUSTOMER", label: "Referral", department: "OPERATIONS", defaultPriority: "LOW" },
  { code: "OFFERS", audience: "CUSTOMER", label: "Offers", department: "OPERATIONS", defaultPriority: "LOW" },
  { code: "SAFETY_COMPLAINT", audience: "CUSTOMER", label: "Safety complaint", department: "TRUST_SAFETY", defaultPriority: "URGENT" },
  { code: "TECHNICAL_ISSUE", audience: "CUSTOMER", label: "Technical issue", department: "TECH", defaultPriority: "NORMAL" },
  { code: "OTHER", audience: "CUSTOMER", label: "Other", department: "OPERATIONS", defaultPriority: "NORMAL" },
  // Partner categories (13)
  { code: "PARTNER_REGISTRATION_KYC", audience: "PARTNER", label: "Registration and KYC", department: "PARTNER_OPS", defaultPriority: "HIGH" },
  { code: "PARTNER_FACILITY_LISTING", audience: "PARTNER", label: "Facility listing", department: "PARTNER_OPS", defaultPriority: "NORMAL" },
  { code: "PARTNER_SLOT_MANAGEMENT", audience: "PARTNER", label: "Slot management", department: "PARTNER_OPS", defaultPriority: "NORMAL" },
  { code: "PARTNER_BOOKING", audience: "PARTNER", label: "Booking", department: "OPERATIONS", defaultPriority: "HIGH" },
  { code: "PARTNER_CHECKIN", audience: "PARTNER", label: "Check-in", department: "TECH", defaultPriority: "HIGH" },
  { code: "PARTNER_EARNINGS", audience: "PARTNER", label: "Earnings", department: "FINANCE", defaultPriority: "HIGH" },
  { code: "PARTNER_COMMISSION", audience: "PARTNER", label: "Commission", department: "FINANCE", defaultPriority: "NORMAL" },
  { code: "PARTNER_PAYOUT", audience: "PARTNER", label: "Payout", department: "FINANCE", defaultPriority: "URGENT" },
  { code: "PARTNER_SETTLEMENT", audience: "PARTNER", label: "Settlement", department: "FINANCE", defaultPriority: "HIGH" },
  { code: "PARTNER_CUSTOMER_DISPUTE", audience: "PARTNER", label: "Customer dispute", department: "TRUST_SAFETY", defaultPriority: "HIGH" },
  { code: "PARTNER_ACCOUNT", audience: "PARTNER", label: "Account", department: "PARTNER_OPS", defaultPriority: "NORMAL" },
  { code: "PARTNER_TECHNICAL_ISSUE", audience: "PARTNER", label: "Technical issue", department: "TECH", defaultPriority: "NORMAL" },
  { code: "PARTNER_OTHER", audience: "PARTNER", label: "Other", department: "PARTNER_OPS", defaultPriority: "LOW" },
];

const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["ASSIGNED", "IN_PROGRESS", "WAITING_ON_REQUESTER", "ESCALATED", "RESOLVED", "CLOSED"],
  ASSIGNED: ["IN_PROGRESS", "WAITING_ON_REQUESTER", "ESCALATED", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["ASSIGNED", "WAITING_ON_REQUESTER", "ESCALATED", "RESOLVED", "CLOSED"],
  WAITING_ON_REQUESTER: ["ASSIGNED", "IN_PROGRESS", "ESCALATED", "RESOLVED", "CLOSED"],
  ESCALATED: ["ASSIGNED", "IN_PROGRESS", "WAITING_ON_REQUESTER", "RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: ["IN_PROGRESS"],
};

export function isValidStatusTransition(from: TicketStatus, to: TicketStatus): boolean {
  if (from === to) return true;
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canRequesterTransition(from: TicketStatus, to: TicketStatus): boolean {
  // Requesters can confirm resolution (RESOLVED -> CLOSED) or reopen an eligible resolved/closed ticket (-> IN_PROGRESS)
  if (from === "RESOLVED" && (to === "CLOSED" || to === "IN_PROGRESS")) return true;
  if (from === "CLOSED" && to === "IN_PROGRESS") return true;
  return false;
}

export function generateTicketNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `FNX-${y}${m}${d}-${rand}`;
}

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

export function validateAttachmentBuffer(
  mimeType: string,
  buffer: Buffer,
  originalFilename: string,
): { ok: true; sanitizedName: string } | { ok: false; error: string } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { ok: false, error: "Unsupported file type. Allowed: PNG, JPEG, WEBP, PDF." };
  }
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: "File exceeds maximum allowed size of 5 MB." };
  }

  // Verify file signature magic bytes so renamed scripts/executables are rejected
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";

  const matchesMime =
    (mimeType === "image/png" && isPng) ||
    (mimeType === "image/jpeg" && isJpeg) ||
    (mimeType === "image/webp" && isWebp) ||
    (mimeType === "application/pdf" && isPdf);

  if (!matchesMime) {
    return { ok: false, error: "File content signature does not match declared MIME type." };
  }

  const sanitizedName =
    originalFilename
      .replace(/\.\.+/g, ".")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/^[._-]+/, "")
      .slice(0, 120) || "attachment";
  return { ok: true, sanitizedName };
}

export function sanitizeSupportText(input: string): { sanitized: string; redactedSecrets: boolean } {
  let text = input;
  let redacted = false;

  // Mask raw card PANs (13-19 consecutive digits) or sensitive token headers if pasted accidentally
  const cardRe = /\b(?:\d[ -]*?){13,19}\b/g;
  if (cardRe.test(text)) {
    text = text.replace(cardRe, "[REDACTED_CARD_NUMBER]");
    redacted = true;
  }

  const panRe = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
  if (panRe.test(text)) {
    text = text.replace(panRe, "[REDACTED_PAN]");
    redacted = true;
  }

  const secretRe = /(fb_session=[^\s;]+|Bearer\s+[A-Za-z0-9._-]{16,}|rzp_live_[A-Za-z0-9]+|sk-[A-Za-z0-9]{16,})/gi;
  if (secretRe.test(text)) {
    text = text.replace(secretRe, "[REDACTED_SECRET]");
    redacted = true;
  }

  return { sanitized: text.trim(), redactedSecrets: redacted };
}

export const KNOWLEDGE_BASE_ENTRIES = [
  {
    id: "kb-refund-buckets",
    categoryCodes: ["REFUND", "CANCELLATION", "WALLET_CREDITS"],
    title: "Cancellation & Refund Policy",
    answer:
      "Bookings cancelled before check-in refund 100% of credits back to their original paid and bonus wallet buckets automatically.",
  },
  {
    id: "kb-qr-window",
    categoryCodes: ["QR_CHECKIN", "BOOKING", "PARTNER_CHECKIN"],
    title: "30-Second Rotating QR Pass",
    answer:
      "The QR check-in code unlocks 2 hours before session start and rotates every 30 seconds. Partners can scan or enter the 6-digit code manually at Partner Desk.",
  },
  {
    id: "kb-settlement-gst",
    categoryCodes: ["PARTNER_EARNINGS", "PARTNER_COMMISSION", "PARTNER_PAYOUT", "PARTNER_SETTLEMENT"],
    title: "Partner Settlement Formula",
    answer:
      "Only ATTENDED sessions are eligible for partner payout. Net Payable = Gross Attended Credits - 25% Platform Commission - 18% GST on Commission (1 Credit = ₹10).",
  },
  {
    id: "kb-device-lock",
    categoryCodes: ["LOGIN_OTP", "ACCOUNT_PROFILE"],
    title: "One-Account-Per-Device Policy",
    answer:
      "Fitnex enforces one account per device to prevent bonus abuse. Verified users switching phones can request an Admin device-lock reset.",
  },
];
