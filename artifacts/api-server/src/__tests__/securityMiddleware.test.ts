import { describe, expect, it, vi } from "vitest";
import { createRateLimiter, isOriginAllowed } from "../middlewares/security";
import { escapeHtml } from "../lib/email";

describe("security hardening", () => {
  it("blocks unauthorized cross-origin CORS requests while permitting configured origins", () => {
    process.env.ALLOWED_ORIGINS = "https://app.fitnex.co.in";
    expect(isOriginAllowed("https://app.fitnex.co.in")).toBe(true);
    expect(isOriginAllowed("https://evil-attacker.example")).toBe(false);
    expect(isOriginAllowed(undefined)).toBe(true);
  });

  it("escapes HTML special characters in outbound email notifications to prevent HTML injection", () => {
    const escaped = escapeHtml(`<script>alert("xss")</script> & 'quote'`);
    expect(escaped).toBe("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;");
  });

  it("enforces rate limiting with HTTP 429 and Retry-After header", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2, keyPrefix: "test-otp" });
    const next = vi.fn();
    const makeRes = () => {
      const headers: Record<string, string> = {};
      return {
        statusCode: 200,
        body: null as unknown,
        setHeader(k: string, v: string) {
          headers[k] = v;
        },
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json(payload: unknown) {
          this.body = payload;
        },
        headers,
      };
    };

    const req = { ip: "127.0.0.1", body: { phone: "9876543210" } } as any;
    const r1 = makeRes();
    const r2 = makeRes();
    const r3 = makeRes();

    limiter(req, r1 as any, next);
    limiter(req, r2 as any, next);
    expect(next).toHaveBeenCalledTimes(2);

    limiter(req, r3 as any, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(r3.statusCode).toBe(429);
    expect(r3.headers["Retry-After"]).toBeDefined();
  });
});
