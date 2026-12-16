import type { Request, Response, NextFunction } from "express";

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), geolocation=(self), microphone=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
}

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const envList = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (const o of envList) allowed.add(o);
  if (process.env.APP_URL) allowed.add(process.env.APP_URL.trim());
  if (process.env.VITE_API_URL) allowed.add(process.env.VITE_API_URL.trim());

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:5173");
    allowed.add("http://127.0.0.1:5173");
    allowed.add("http://localhost:8081");
    allowed.add("http://127.0.0.1:8081");
  }
  return allowed;
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin or server-to-server CLI/curl without Origin header
  const allowed = getAllowedOrigins();
  return allowed.has(origin);
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(opts: { windowMs: number; max: number; keyPrefix: string }) {
  const store = new Map<string, Bucket>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    const phonePart =
      typeof (req.body as Record<string, unknown> | undefined)?.phone === "string"
        ? String((req.body as Record<string, unknown>).phone).slice(-10)
        : "";
    const key = `${opts.keyPrefix}:${req.ip ?? "local"}:${phonePart}`;
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + opts.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > opts.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please wait ${retryAfterSec} seconds and try again.`,
      });
      return;
    }
    next();
  };
}
