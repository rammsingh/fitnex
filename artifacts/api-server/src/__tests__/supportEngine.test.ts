import { describe, expect, it } from "vitest";
import {
  SUPPORT_CATEGORIES_SEED,
  canRequesterTransition,
  generateTicketNumber,
  isValidStatusTransition,
  sanitizeSupportText,
  validateAttachmentBuffer,
} from "../utils/supportEngine";
import { classifySupportTicketHeuristic } from "../services/aiEngine";

describe("supportEngine", () => {
  it("contains all 14 customer categories and 13 partner categories", () => {
    const cust = SUPPORT_CATEGORIES_SEED.filter((c) => c.audience === "CUSTOMER");
    const part = SUPPORT_CATEGORIES_SEED.filter((c) => c.audience === "PARTNER");
    expect(cust.length).toBeGreaterThanOrEqual(14);
    expect(part.length).toBeGreaterThanOrEqual(13);
    expect(new Set(SUPPORT_CATEGORIES_SEED.map((c) => c.code)).size).toBe(
      SUPPORT_CATEGORIES_SEED.length,
    );
  });

  it("enforces valid ticket status transitions and requester restrictions", () => {
    expect(isValidStatusTransition("OPEN", "ASSIGNED")).toBe(true);
    expect(isValidStatusTransition("OPEN", "ESCALATED")).toBe(true);
    expect(isValidStatusTransition("RESOLVED", "CLOSED")).toBe(true);
    expect(isValidStatusTransition("RESOLVED", "IN_PROGRESS")).toBe(true); // reopen
    expect(isValidStatusTransition("CLOSED", "OPEN")).toBe(false);

    expect(canRequesterTransition("RESOLVED", "CLOSED")).toBe(true);
    expect(canRequesterTransition("RESOLVED", "IN_PROGRESS")).toBe(true);
    expect(canRequesterTransition("CLOSED", "IN_PROGRESS")).toBe(true);
    expect(canRequesterTransition("OPEN", "ESCALATED")).toBe(false);
    expect(canRequesterTransition("IN_PROGRESS", "RESOLVED")).toBe(false);
  });

  it("validates PNG/PDF magic bytes and rejects spoofed or oversized files", () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const okPng = validateAttachmentBuffer("image/png", validPng, "receipt ../hack.png");
    expect(okPng.ok).toBe(true);
    if (okPng.ok) {
      expect(okPng.sanitizedName).not.toContain("..");
    }

    const fakePng = Buffer.from("<script>alert(1)</script>");
    const badMagic = validateAttachmentBuffer("image/png", fakePng, "xss.png");
    expect(badMagic.ok).toBe(false);

    const exeMime = validateAttachmentBuffer("application/x-msdownload", validPng, "bad.exe");
    expect(exeMime.ok).toBe(false);

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 10, 0x25);
    const tooBig = validateAttachmentBuffer("application/pdf", oversized, "big.pdf");
    expect(tooBig.ok).toBe(false);
  });

  it("redacts accidental credential, PAN, or card number leaks from support messages", () => {
    const { sanitized, redactedSecrets } = sanitizeSupportText(
      "My session fb_session=abc123456789012345, PAN ABCDE1234F, and card 4111 2222 3333 4444 failed",
    );
    expect(redactedSecrets).toBe(true);
    expect(sanitized).toContain("[REDACTED_SECRET]");
    expect(sanitized).toContain("[REDACTED_PAN]");
    expect(sanitized).toContain("[REDACTED_CARD_NUMBER]");
    expect(sanitized).not.toContain("ABCDE1234F");
    expect(sanitized).not.toContain("4111 2222 3333 4444");
  });

  it("generates unique formatted ticket IDs and classifies urgency via SupportIntelligenceAgent", () => {
    const num = generateTicketNumber(new Date("2026-12-16T10:00:00Z"));
    expect(num).toMatch(/^FNX-20261216-\d{6}$/);

    const safety = classifySupportTicketHeuristic({
      subject: "Unsafe equipment injury hazard",
      description: "Member had an injury due to unsafe locker area",
      categoryCode: "OTHER",
      audience: "CUSTOMER",
    });
    expect(safety.suggestedCategory).toBe("SAFETY_COMPLAINT");
    expect(safety.suggestedPriority).toBe("URGENT");
    expect(safety.sentiment).toBe("SAFETY_RISK");

    const refund = classifySupportTicketHeuristic({
      subject: "Refund missing after cancel",
      description: "Cancelled my slot but wallet credits refund did not arrive",
      categoryCode: "BOOKING",
      audience: "CUSTOMER",
    });
    expect(refund.suggestedCategory).toBe("REFUND");
    expect(refund.kbMatches.length).toBeGreaterThan(0);
    expect(refund.draftReply.length).toBeGreaterThan(20);
  });
});
