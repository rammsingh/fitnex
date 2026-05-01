import type { Request, Response, NextFunction } from "express";
import { eq, gt, and } from "drizzle-orm";
import { db, sessionsTable, usersTable } from "@workspace/db";
import crypto from "crypto";

export const SESSION_COOKIE = "fb_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export type SessionUser = {
  id: string;
  phone: string;
  fullName: string;
  role: string;
  isSuperAdmin: boolean;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

export async function createSession(userId: string): Promise<string> {
  const id = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(sessionsTable).values({ id, userId, expiresAt });
  return id;
}

export async function destroySession(id: string): Promise<void> {
  await db.delete(sessionsTable).where(eq(sessionsTable.id, id));
}

export function setSessionCookie(res: Response, sessionId: string) {
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function loadSessionUser(req: Request): Promise<SessionUser | null> {
  const sessionId = (req as Request & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  if (!sessionId) return null;

  const now = new Date();
  const [row] = await db
    .select({
      userId:       sessionsTable.userId,
      phone:        usersTable.phone,
      fullName:     usersTable.fullName,
      role:         usersTable.role,
      isSuperAdmin: usersTable.isSuperAdmin,
    })
    .from(sessionsTable)
    .innerJoin(usersTable, eq(usersTable.id, sessionsTable.userId))
    .where(and(eq(sessionsTable.id, sessionId), gt(sessionsTable.expiresAt, now)));

  if (!row) return null;
  return {
    id:           row.userId,
    phone:        row.phone,
    fullName:     row.fullName,
    role:         row.role,
    isSuperAdmin: row.isSuperAdmin,
  };
}

export async function attachUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const user = await loadSessionUser(req);
    if (user) req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (!req.user.isSuperAdmin && req.user.role !== "ADMIN") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }
  next();
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  if (!req.user.isSuperAdmin) {
    res.status(403).json({ error: "Super Admin access required" });
    return;
  }
  next();
}

export function requireRole(roles: string[]) {
  return function (req: Request, res: Response, next: NextFunction) {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (!req.user.isSuperAdmin && !roles.includes(req.user.role)) {
      res.status(403).json({ error: `Access requires one of: ${roles.join(", ")}` });
      return;
    }
    next();
  };
}
