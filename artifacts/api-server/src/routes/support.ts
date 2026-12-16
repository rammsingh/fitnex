import express, { Router, type IRouter, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import {
  bookingsTable,
  creditLedgerTable,
  facilitiesTable,
  payoutsTable,
  slotsTable,
  supportAssignmentsTable,
  supportAttachmentsTable,
  supportAuditLogsTable,
  supportCategoriesTable,
  supportInternalNotesTable,
  supportMessagesTable,
  supportSatisfactionTable,
  supportSlaConfigsTable,
  supportStatusHistoryTable,
  supportTicketsTable,
  usersTable,
} from "@workspace/db";
import { db } from "@workspace/db";
import { z } from "zod";
import { requireAdmin, requireAuth } from "../middlewares/session";
import { createNotification, notifyAdminsForSupport } from "../lib/notify";
import { sendSupportEmail } from "../lib/email";
import {
  SUPPORT_CATEGORIES_SEED,
  canRequesterTransition,
  generateTicketNumber,
  isValidStatusTransition,
  sanitizeSupportText,
  validateAttachmentBuffer,
  type TicketPriority,
  type TicketStatus,
} from "../utils/supportEngine";
import { classifySupportTicketHeuristic, checkAiBudgetAndStop, recordAiUsage } from "../services/aiEngine";

const router: IRouter = Router();

const STORAGE_DIR = path.resolve(process.cwd(), "storage", "support-attachments");

async function ensureSupportCategoriesSeeded() {
  await db
    .insert(supportCategoriesTable)
    .values(
      SUPPORT_CATEGORIES_SEED.map((c) => ({
        code: c.code,
        audience: c.audience,
        label: c.label,
        department: c.department,
        defaultPriority: c.defaultPriority,
        isActive: true,
      })),
    )
    .onConflictDoNothing({ target: supportCategoriesTable.code });
}

function isAdminUser(user: NonNullable<Request["user"]>): boolean {
  return user.role === "ADMIN" || user.isSuperAdmin;
}

function canAccessTicket(
  user: NonNullable<Request["user"]>,
  ticket: { requesterId: string; assignedToId: string | null },
): boolean {
  if (isAdminUser(user)) return true;
  if (ticket.requesterId === user.id) return true;
  if (ticket.assignedToId && ticket.assignedToId === user.id) return true;
  return false;
}

function getParamId(req: Request, key = "id"): string {
  const v = req.params[key];
  return Array.isArray(v) ? v[0] : v;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ── List Categories ──────────────────────────────────────────────────────────
router.get("/support/categories", requireAuth, async (req, res): Promise<void> => {
  await ensureSupportCategoriesSeeded();
  const audience = typeof req.query.audience === "string" ? req.query.audience.toUpperCase() : undefined;
  const rows = audience
    ? await db
        .select()
        .from(supportCategoriesTable)
        .where(and(eq(supportCategoriesTable.isActive, true), eq(supportCategoriesTable.audience, audience)))
    : await db.select().from(supportCategoriesTable).where(eq(supportCategoriesTable.isActive, true));
  res.json(rows);
});

// ── Context Links (for 1-click booking/facility/ledger linking) ──────────────
router.get("/support/context-links", requireAuth, async (req, res): Promise<void> => {
  const userId = req.user!.id;
  const recentBookings = await db
    .select({
      id: bookingsTable.id,
      status: bookingsTable.status,
      creditsCharged: bookingsTable.creditsCharged,
      facilityName: facilitiesTable.name,
      startTime: slotsTable.startTime,
    })
    .from(bookingsTable)
    .innerJoin(slotsTable, eq(bookingsTable.slotId, slotsTable.id))
    .innerJoin(facilitiesTable, eq(slotsTable.facilityId, facilitiesTable.id))
    .where(eq(bookingsTable.userId, userId))
    .orderBy(desc(bookingsTable.createdAt))
    .limit(15);

  const recentLedger = await db
    .select({
      id: creditLedgerTable.id,
      type: creditLedgerTable.type,
      amount: creditLedgerTable.amount,
      description: creditLedgerTable.description,
      createdAt: creditLedgerTable.createdAt,
    })
    .from(creditLedgerTable)
    .where(eq(creditLedgerTable.userId, userId))
    .orderBy(desc(creditLedgerTable.createdAt))
    .limit(15);

  const ownedFacilities = await db
    .select({ id: facilitiesTable.id, name: facilitiesTable.name, city: facilitiesTable.city })
    .from(facilitiesTable)
    .where(eq(facilitiesTable.ownerId, userId));

  const recentPayouts = await db
    .select({
      id: payoutsTable.id,
      amountCredits: payoutsTable.amountCredits,
      status: payoutsTable.status,
      requestedAt: payoutsTable.requestedAt,
    })
    .from(payoutsTable)
    .where(eq(payoutsTable.ownerId, userId))
    .orderBy(desc(payoutsTable.requestedAt))
    .limit(10);

  res.json({
    bookings: recentBookings,
    ledgerEntries: recentLedger,
    facilities: ownedFacilities,
    payouts: recentPayouts,
  });
});

// ── Create Ticket ────────────────────────────────────────────────────────────
const CreateTicketSchema = z.object({
  audience: z.enum(["CUSTOMER", "PARTNER"]).default("CUSTOMER"),
  categoryCode: z.string().min(1),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  subject: z.string().min(4).max(160),
  description: z.string().min(8).max(4000),
  facilityId: z.string().uuid().optional(),
  bookingId: z.string().uuid().optional(),
  ledgerEntryId: z.string().uuid().optional(),
  payoutId: z.string().uuid().optional(),
  paymentReference: z.string().max(120).optional(),
});

router.post("/support/tickets", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateTicketSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const user = req.user!;
  const data = parsed.data;

  // Enforce role alignment for Partner tickets
  if (data.audience === "PARTNER" && user.role !== "PARTNER" && !isAdminUser(user)) {
    res.status(403).json({ error: "Partner support category is restricted to registered Partner accounts." });
    return;
  }

  await ensureSupportCategoriesSeeded();
  const [category] = await db
    .select()
    .from(supportCategoriesTable)
    .where(eq(supportCategoriesTable.code, data.categoryCode));

  if (!category || category.audience !== data.audience) {
    res.status(400).json({ error: "Invalid support category for selected portal." });
    return;
  }

  // Verify linked ownership when non-admin supplies booking/ledger/payout IDs
  if (!isAdminUser(user)) {
    if (data.bookingId) {
      const [b] = await db.select({ userId: bookingsTable.userId }).from(bookingsTable).where(eq(bookingsTable.id, data.bookingId));
      if (!b || (data.audience === "CUSTOMER" && b.userId !== user.id)) {
        res.status(403).json({ error: "Cannot link a booking belonging to another account." });
        return;
      }
    }
    if (data.ledgerEntryId) {
      const [l] = await db.select({ userId: creditLedgerTable.userId }).from(creditLedgerTable).where(eq(creditLedgerTable.id, data.ledgerEntryId));
      if (!l || l.userId !== user.id) {
        res.status(403).json({ error: "Cannot link a ledger transaction belonging to another account." });
        return;
      }
    }
    if (data.payoutId) {
      const [p] = await db.select({ ownerId: payoutsTable.ownerId }).from(payoutsTable).where(eq(payoutsTable.id, data.payoutId));
      if (!p || p.ownerId !== user.id) {
        res.status(403).json({ error: "Cannot link a payout belonging to another partner." });
        return;
      }
    }
  }

  const cleanSubj = sanitizeSupportText(data.subject);
  const cleanDesc = sanitizeSupportText(data.description);
  const aiTriage = classifySupportTicketHeuristic({
    subject: cleanSubj.sanitized,
    description: cleanDesc.sanitized,
    categoryCode: category.code,
    audience: data.audience,
  });

  const requestedPriority = data.priority ?? (category.defaultPriority as TicketPriority);
  const ticketNumber = generateTicketNumber();

  const created = await db.transaction(async (tx) => {
    const [ticket] = await tx
      .insert(supportTicketsTable)
      .values({
        ticketNumber,
        requesterId: user.id,
        requesterRole: data.audience,
        categoryCode: category.code,
        department: category.department,
        subject: cleanSubj.sanitized,
        description: cleanDesc.sanitized,
        priority: requestedPriority,
        status: "OPEN",
        facilityId: data.facilityId ?? null,
        bookingId: data.bookingId ?? null,
        ledgerEntryId: data.ledgerEntryId ?? null,
        payoutId: data.payoutId ?? null,
        paymentReference: data.paymentReference?.trim() || null,
        aiSuggestedCategory: aiTriage.suggestedCategory,
        aiSuggestedPriority: aiTriage.suggestedPriority,
        aiSentiment: aiTriage.sentiment,
        aiUrgencyScore: aiTriage.urgencyScore,
      })
      .returning();

    await tx.insert(supportMessagesTable).values({
      ticketId: ticket.id,
      senderId: user.id,
      senderRole: data.audience,
      body: cleanDesc.sanitized,
    });

    await tx.insert(supportStatusHistoryTable).values({
      ticketId: ticket.id,
      actorId: user.id,
      actorRole: user.role,
      fromStatus: null,
      toStatus: "OPEN",
      reason: "Ticket created",
    });

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: user.id,
      action: "TICKET_CREATED",
      metadata: {
        ticketNumber,
        categoryCode: category.code,
        priority: requestedPriority,
        redactedSecrets: cleanSubj.redactedSecrets || cleanDesc.redactedSecrets,
      },
    });

    return ticket;
  });

  // Notify requester + admins (fire-and-forget)
  createNotification({
    userId: user.id,
    type: "SUPPORT_CREATED",
    title: `Support Ticket ${created.ticketNumber} Created`,
    body: `We received your request: "${created.subject}". Track progress in Fitnex Support Centre.`,
    metadata: { ticketId: created.id, ticketNumber: created.ticketNumber },
  }).catch(() => {});

  notifyAdminsForSupport({
    ticketId: created.id,
    ticketNumber: created.ticketNumber,
    subject: created.subject,
    priority: created.priority,
  }).catch(() => {});

  const [dbUser] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, user.id));
  if (dbUser?.email) {
    sendSupportEmail({
      to: dbUser.email,
      ticketNumber: created.ticketNumber,
      subject: created.subject,
      heading: "Your Support Ticket Has Been Created",
      bodyText: `We have logged your ${category.label} request (${created.priority} priority). A support specialist will review it shortly.`,
    }).catch(() => {});
  }

  res.status(201).json(created);
});

// ── List Tickets (Paginated, Searchable, Role-Scoped) ────────────────────────
router.get("/support/tickets", requireAuth, async (req, res): Promise<void> => {
  const user = req.user!;
  const isAdmin = isAdminUser(user);
  const page = Math.max(1, Number(req.query.page ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20) || 20));
  const offset = (page - 1) * limit;

  const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
  const priority = typeof req.query.priority === "string" && req.query.priority ? req.query.priority : undefined;
  const audience = typeof req.query.audience === "string" && req.query.audience ? req.query.audience : undefined;
  const categoryCode = typeof req.query.categoryCode === "string" && req.query.categoryCode ? req.query.categoryCode : undefined;
  const unassignedOnly = req.query.unassigned === "true";
  const search = typeof req.query.q === "string" ? req.query.q.trim() : "";

  const conditions = [];
  if (!isAdmin) {
    conditions.push(eq(supportTicketsTable.requesterId, user.id));
  }
  if (status) conditions.push(eq(supportTicketsTable.status, status));
  if (priority) conditions.push(eq(supportTicketsTable.priority, priority));
  if (audience) conditions.push(eq(supportTicketsTable.requesterRole, audience));
  if (categoryCode) conditions.push(eq(supportTicketsTable.categoryCode, categoryCode));
  if (unassignedOnly && isAdmin) conditions.push(sql`${supportTicketsTable.assignedToId} IS NULL`);

  if (search) {
    const pattern = `%${search}%`;
    conditions.push(
      or(
        ilike(supportTicketsTable.ticketNumber, pattern),
        ilike(supportTicketsTable.subject, pattern),
        ilike(supportTicketsTable.paymentReference, pattern),
        ilike(usersTable.fullName, pattern),
        ilike(usersTable.phone, pattern),
      )!,
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: supportTicketsTable.id,
      ticketNumber: supportTicketsTable.ticketNumber,
      requesterId: supportTicketsTable.requesterId,
      requesterName: usersTable.fullName,
      requesterPhone: usersTable.phone,
      requesterRole: supportTicketsTable.requesterRole,
      categoryCode: supportTicketsTable.categoryCode,
      department: supportTicketsTable.department,
      subject: supportTicketsTable.subject,
      priority: supportTicketsTable.priority,
      status: supportTicketsTable.status,
      assignedToId: supportTicketsTable.assignedToId,
      reopenCount: supportTicketsTable.reopenCount,
      aiSentiment: supportTicketsTable.aiSentiment,
      version: supportTicketsTable.version,
      createdAt: supportTicketsTable.createdAt,
      updatedAt: supportTicketsTable.updatedAt,
    })
    .from(supportTicketsTable)
    .innerJoin(usersTable, eq(supportTicketsTable.requesterId, usersTable.id))
    .where(whereClause)
    .orderBy(desc(supportTicketsTable.updatedAt))
    .limit(limit)
    .offset(offset);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(supportTicketsTable)
    .innerJoin(usersTable, eq(supportTicketsTable.requesterId, usersTable.id))
    .where(whereClause);

  res.json({
    tickets: rows,
    pagination: {
      page,
      limit,
      total: Number(countRow?.total ?? 0),
      totalPages: Math.max(1, Math.ceil(Number(countRow?.total ?? 0) / limit)),
    },
  });
});

// ── Ticket Detail (Never leaks internal notes to non-admins!) ────────────────
router.get("/support/tickets/:id", requireAuth, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const [ticket] = await db
    .select()
    .from(supportTicketsTable)
    .where(eq(supportTicketsTable.id, ticketId));

  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  if (!canAccessTicket(req.user!, ticket)) {
    res.status(403).json({ error: "Forbidden: You do not have access to this ticket." });
    return;
  }

  const isAdmin = isAdminUser(req.user!);

  const [requester] = await db
    .select({ id: usersTable.id, fullName: usersTable.fullName, phone: usersTable.phone, role: usersTable.role })
    .from(usersTable)
    .where(eq(usersTable.id, ticket.requesterId));

  const assignee = ticket.assignedToId
    ? (
        await db
          .select({ id: usersTable.id, fullName: usersTable.fullName })
          .from(usersTable)
          .where(eq(usersTable.id, ticket.assignedToId))
      )[0] ?? null
    : null;

  const messages = await db
    .select({
      id: supportMessagesTable.id,
      senderId: supportMessagesTable.senderId,
      senderName: usersTable.fullName,
      senderRole: supportMessagesTable.senderRole,
      body: supportMessagesTable.body,
      createdAt: supportMessagesTable.createdAt,
    })
    .from(supportMessagesTable)
    .innerJoin(usersTable, eq(supportMessagesTable.senderId, usersTable.id))
    .where(eq(supportMessagesTable.ticketId, ticket.id))
    .orderBy(supportMessagesTable.createdAt);

  // Security isolation: DO NOT query or expose internal notes, AI private fields, or audit logs to non-admin users!
  const internalNotes = isAdmin
    ? await db
        .select({
          id: supportInternalNotesTable.id,
          authorId: supportInternalNotesTable.authorId,
          authorName: usersTable.fullName,
          note: supportInternalNotesTable.note,
          createdAt: supportInternalNotesTable.createdAt,
        })
        .from(supportInternalNotesTable)
        .innerJoin(usersTable, eq(supportInternalNotesTable.authorId, usersTable.id))
        .where(eq(supportInternalNotesTable.ticketId, ticket.id))
        .orderBy(supportInternalNotesTable.createdAt)
    : [];

  const attachments = await db
    .select({
      id: supportAttachmentsTable.id,
      originalFilename: supportAttachmentsTable.originalFilename,
      mimeType: supportAttachmentsTable.mimeType,
      sizeBytes: supportAttachmentsTable.sizeBytes,
      uploaderId: supportAttachmentsTable.uploaderId,
      createdAt: supportAttachmentsTable.createdAt,
    })
    .from(supportAttachmentsTable)
    .where(eq(supportAttachmentsTable.ticketId, ticket.id))
    .orderBy(supportAttachmentsTable.createdAt);

  const statusHistory = await db
    .select({
      id: supportStatusHistoryTable.id,
      actorRole: supportStatusHistoryTable.actorRole,
      fromStatus: supportStatusHistoryTable.fromStatus,
      toStatus: supportStatusHistoryTable.toStatus,
      reason: supportStatusHistoryTable.reason,
      createdAt: supportStatusHistoryTable.createdAt,
    })
    .from(supportStatusHistoryTable)
    .where(eq(supportStatusHistoryTable.ticketId, ticket.id))
    .orderBy(supportStatusHistoryTable.createdAt);

  const [satisfaction] = await db
    .select()
    .from(supportSatisfactionTable)
    .where(eq(supportSatisfactionTable.ticketId, ticket.id));

  const auditLogs = isAdmin
    ? await db
        .select()
        .from(supportAuditLogsTable)
        .where(eq(supportAuditLogsTable.ticketId, ticket.id))
        .orderBy(desc(supportAuditLogsTable.createdAt))
    : [];

  res.json({
    ticket: isAdmin
      ? ticket
      : {
          id: ticket.id,
          ticketNumber: ticket.ticketNumber,
          requesterId: ticket.requesterId,
          requesterRole: ticket.requesterRole,
          categoryCode: ticket.categoryCode,
          department: ticket.department,
          subject: ticket.subject,
          description: ticket.description,
          priority: ticket.priority,
          status: ticket.status,
          facilityId: ticket.facilityId,
          bookingId: ticket.bookingId,
          ledgerEntryId: ticket.ledgerEntryId,
          payoutId: ticket.payoutId,
          paymentReference: ticket.paymentReference,
          resolutionSummary: ticket.resolutionSummary,
          resolvedAt: ticket.resolvedAt,
          closedAt: ticket.closedAt,
          reopenCount: ticket.reopenCount,
          version: ticket.version,
          createdAt: ticket.createdAt,
          updatedAt: ticket.updatedAt,
        },
    requester,
    assignee,
    messages,
    internalNotes,
    attachments,
    statusHistory,
    satisfaction: satisfaction ?? null,
    auditLogs,
  });
});

// ── Reply to Ticket ──────────────────────────────────────────────────────────
const ReplySchema = z.object({
  body: z.string().min(1).max(4000),
});

router.post("/support/tickets/:id/messages", requireAuth, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const parsed = ReplySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  if (!canAccessTicket(req.user!, ticket)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const user = req.user!;
  const isAdmin = isAdminUser(user);
  const { sanitized, redactedSecrets } = sanitizeSupportText(parsed.data.body);

  const inserted = await db.transaction(async (tx) => {
    const [msg] = await tx
      .insert(supportMessagesTable)
      .values({
        ticketId: ticket.id,
        senderId: user.id,
        senderRole: isAdmin ? "SUPPORT_AGENT" : ticket.requesterRole,
        body: sanitized,
      })
      .returning();

    const now = new Date();
    const nextStatus =
      isAdmin && ticket.status === "OPEN"
        ? "IN_PROGRESS"
        : !isAdmin && ticket.status === "WAITING_ON_REQUESTER"
          ? "IN_PROGRESS"
          : ticket.status;

    await tx
      .update(supportTicketsTable)
      .set({
        status: nextStatus,
        firstRespondedAt: isAdmin && !ticket.firstRespondedAt ? now : ticket.firstRespondedAt,
        updatedAt: now,
        version: ticket.version + 1,
      })
      .where(eq(supportTicketsTable.id, ticket.id));

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: user.id,
      action: isAdmin ? "AGENT_REPLIED" : "REQUESTER_REPLIED",
      metadata: { messageId: msg.id, redactedSecrets },
    });

    return { msg, nextStatus };
  });

  if (isAdmin) {
    createNotification({
      userId: ticket.requesterId,
      type: "SUPPORT_REPLY",
      title: `Reply on Ticket ${ticket.ticketNumber}`,
      body: sanitized.slice(0, 140),
      metadata: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber },
    }).catch(() => {});
  } else {
    notifyAdminsForSupport({
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: `Requester replied on ${ticket.subject}`,
      priority: ticket.priority,
    }).catch(() => {});
  }

  res.status(201).json(inserted.msg);
});

// ── Internal Staff Notes (Admin Only) ────────────────────────────────────────
const NoteSchema = z.object({ note: z.string().min(1).max(3000) });

router.post("/support/tickets/:id/notes", requireAdmin, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const parsed = NoteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [ticket] = await db.select({ id: supportTicketsTable.id }).from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const { sanitized } = sanitizeSupportText(parsed.data.note);
  const [created] = await db.transaction(async (tx) => {
    const [noteRow] = await tx
      .insert(supportInternalNotesTable)
      .values({
        ticketId: ticket.id,
        authorId: req.user!.id,
        note: sanitized,
      })
      .returning();

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: req.user!.id,
      action: "INTERNAL_NOTE_ADDED",
      metadata: { noteId: noteRow.id },
    });
    return [noteRow];
  });

  res.status(201).json(created);
});

// ── Upload Attachment (Supports JSON base64 or raw binary stream) ────────────
const Base64AttachmentSchema = z.object({
  filename: z.string().min(1).max(160),
  mimeType: z.string().min(3).max(80),
  dataBase64: z.string().min(4),
  messageId: z.string().uuid().optional(),
});

router.post(
  "/support/tickets/:id/attachments",
  requireAuth,
  express.raw({ type: ["image/png", "image/jpeg", "image/webp", "application/pdf"], limit: "6mb" }),
  async (req: Request, res: Response): Promise<void> => {
    const ticketId = getParamId(req);
    if (!UUID_RE.test(ticketId)) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }

    const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
    if (!ticket) {
      res.status(404).json({ error: "Ticket not found" });
      return;
    }
    if (!canAccessTicket(req.user!, ticket)) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    let fileBuf: Buffer;
    let mimeType: string;
    let filename: string;
    let messageId: string | null = null;

    if (Buffer.isBuffer(req.body)) {
      fileBuf = req.body;
      mimeType = (req.headers["content-type"] ?? "").split(";")[0].trim();
      const rawHeader = req.headers["x-file-name"];
      filename = decodeURIComponent(typeof rawHeader === "string" ? rawHeader : "upload");
    } else {
      const parsed = Base64AttachmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid attachment payload." });
        return;
      }
      mimeType = parsed.data.mimeType;
      filename = parsed.data.filename;
      messageId = parsed.data.messageId ?? null;
      const cleanedB64 = parsed.data.dataBase64.replace(/^data:[^;]+;base64,/, "");
      fileBuf = Buffer.from(cleanedB64, "base64");
    }

    const check = validateAttachmentBuffer(mimeType, fileBuf, filename);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }

    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    const storageKey = `${crypto.randomUUID()}_${check.sanitizedName}`;
    const fullPath = path.join(STORAGE_DIR, storageKey);
    fs.writeFileSync(fullPath, fileBuf);

    const [att] = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(supportAttachmentsTable)
        .values({
          ticketId: ticket.id,
          messageId,
          uploaderId: req.user!.id,
          originalFilename: check.sanitizedName,
          mimeType,
          sizeBytes: fileBuf.length,
          storageKey,
        })
        .returning({
          id: supportAttachmentsTable.id,
          ticketId: supportAttachmentsTable.ticketId,
          originalFilename: supportAttachmentsTable.originalFilename,
          mimeType: supportAttachmentsTable.mimeType,
          sizeBytes: supportAttachmentsTable.sizeBytes,
          createdAt: supportAttachmentsTable.createdAt,
        });

      await tx.insert(supportAuditLogsTable).values({
        ticketId: ticket.id,
        actorId: req.user!.id,
        action: "ATTACHMENT_UPLOADED",
        metadata: { attachmentId: row.id, mimeType, sizeBytes: fileBuf.length },
      });
      return [row];
    });

    res.status(201).json(att);
  },
);

// ── Secure Attachment Download (Never exposes disk path) ─────────────────────
router.get("/support/attachments/:attachmentId", requireAuth, async (req, res): Promise<void> => {
  const attId = getParamId(req, "attachmentId");
  if (!UUID_RE.test(attId)) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const [att] = await db
    .select()
    .from(supportAttachmentsTable)
    .where(eq(supportAttachmentsTable.id, attId));

  if (!att) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, att.ticketId));
  if (!ticket || !canAccessTicket(req.user!, ticket)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  // Prevent path traversal strictly via basename resolution
  const safeKey = path.basename(att.storageKey);
  const fullPath = path.join(STORAGE_DIR, safeKey);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: "Stored file not found" });
    return;
  }

  res.setHeader("Content-Type", att.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Disposition", `inline; filename="${att.originalFilename}"`);
  fs.createReadStream(fullPath).pipe(res);
});

// ── Assign / Reassign Ticket (Admin Only) ────────────────────────────────────
const AssignSchema = z.object({
  assignedToId: z.string().uuid().nullable().optional(),
  department: z.enum(["OPERATIONS", "FINANCE", "TRUST_SAFETY", "TECH", "PARTNER_OPS"]).optional(),
  note: z.string().max(500).optional(),
});

router.patch("/support/tickets/:id/assign", requireAdmin, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const parsed = AssignSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const nextAssignee = parsed.data.assignedToId === undefined ? ticket.assignedToId : parsed.data.assignedToId;
  const nextDept = parsed.data.department ?? ticket.department;
  const nextStatus = ticket.status === "OPEN" && nextAssignee ? "ASSIGNED" : ticket.status;

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(supportTicketsTable)
      .set({
        assignedToId: nextAssignee,
        department: nextDept,
        status: nextStatus,
        updatedAt: new Date(),
        version: ticket.version + 1,
      })
      .where(and(eq(supportTicketsTable.id, ticket.id), eq(supportTicketsTable.version, ticket.version)))
      .returning();

    if (!row) return null;

    await tx.insert(supportAssignmentsTable).values({
      ticketId: ticket.id,
      assignedToId: nextAssignee,
      assignedById: req.user!.id,
      department: nextDept,
      note: parsed.data.note ?? null,
    });

    if (nextStatus !== ticket.status) {
      await tx.insert(supportStatusHistoryTable).values({
        ticketId: ticket.id,
        actorId: req.user!.id,
        actorRole: req.user!.role,
        fromStatus: ticket.status,
        toStatus: nextStatus,
        reason: parsed.data.note ?? "Assigned to support specialist",
      });
    }

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: req.user!.id,
      action: "TICKET_ASSIGNED",
      metadata: { assignedToId: nextAssignee, department: nextDept },
    });

    return row;
  });

  if (!updated) {
    res.status(409).json({ error: "Concurrent modification detected. Refresh ticket and retry." });
    return;
  }

  res.json(updated);
});

// ── Status / Escalate / Resolve / Reopen (Optimistic Locking) ────────────────
const StatusUpdateSchema = z.object({
  status: z.enum(["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_ON_REQUESTER", "ESCALATED", "RESOLVED", "CLOSED"]),
  reason: z.string().max(1000).optional(),
  resolutionSummary: z.string().max(2000).optional(),
  escalationReason: z.string().max(1000).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  expectedVersion: z.number().int().positive().optional(),
});

router.patch("/support/tickets/:id/status", requireAuth, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const parsed = StatusUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const user = req.user!;
  const isAdmin = isAdminUser(user);

  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  if (!canAccessTicket(user, ticket)) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const fromStatus = ticket.status as TicketStatus;
  const toStatus = parsed.data.status as TicketStatus;

  if (!isValidStatusTransition(fromStatus, toStatus)) {
    res.status(400).json({ error: `Invalid transition from ${fromStatus} to ${toStatus}` });
    return;
  }

  // Non-admins can only confirm resolution (RESOLVED -> CLOSED) or reopen RESOLVED/CLOSED -> IN_PROGRESS
  if (!isAdmin && !canRequesterTransition(fromStatus, toStatus)) {
    res.status(403).json({ error: "Only support administrators can perform this workflow transition." });
    return;
  }

  if (parsed.data.expectedVersion !== undefined && parsed.data.expectedVersion !== ticket.version) {
    res.status(409).json({ error: "Ticket was updated concurrently by another user. Refresh and retry." });
    return;
  }

  const now = new Date();
  const isReopen = (fromStatus === "RESOLVED" || fromStatus === "CLOSED") && toStatus === "IN_PROGRESS";

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(supportTicketsTable)
      .set({
        status: toStatus,
        priority: isAdmin && parsed.data.priority ? parsed.data.priority : ticket.priority,
        resolutionSummary:
          toStatus === "RESOLVED" && parsed.data.resolutionSummary
            ? parsed.data.resolutionSummary.trim()
            : ticket.resolutionSummary,
        escalatedAt: toStatus === "ESCALATED" ? now : ticket.escalatedAt,
        escalationReason:
          toStatus === "ESCALATED" ? (parsed.data.escalationReason ?? parsed.data.reason ?? "Urgent escalation") : ticket.escalationReason,
        resolvedAt: toStatus === "RESOLVED" ? now : ticket.resolvedAt,
        closedAt: toStatus === "CLOSED" ? now : ticket.closedAt,
        reopenCount: isReopen ? ticket.reopenCount + 1 : ticket.reopenCount,
        updatedAt: now,
        version: ticket.version + 1,
      })
      .where(and(eq(supportTicketsTable.id, ticket.id), eq(supportTicketsTable.version, ticket.version)))
      .returning();

    if (!row) return null;

    await tx.insert(supportStatusHistoryTable).values({
      ticketId: ticket.id,
      actorId: user.id,
      actorRole: user.role,
      fromStatus,
      toStatus,
      reason: parsed.data.reason ?? parsed.data.escalationReason ?? parsed.data.resolutionSummary ?? null,
    });

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: user.id,
      action: toStatus === "ESCALATED" ? "TICKET_ESCALATED" : isReopen ? "TICKET_REOPENED" : "STATUS_CHANGED",
      metadata: { fromStatus, toStatus, reason: parsed.data.reason },
    });

    return row;
  });

  if (!updated) {
    res.status(409).json({ error: "Concurrent update conflict detected. Refresh and retry." });
    return;
  }

  createNotification({
    userId: ticket.requesterId,
    type: toStatus === "ESCALATED" ? "SUPPORT_ESCALATED" : "SUPPORT_STATUS",
    title: `Ticket ${ticket.ticketNumber} is now ${toStatus}`,
    body: parsed.data.resolutionSummary ?? parsed.data.reason ?? `Status updated from ${fromStatus} to ${toStatus}.`,
    metadata: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, status: toStatus },
  }).catch(() => {});

  if (toStatus === "ESCALATED") {
    notifyAdminsForSupport({
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      priority: updated.priority,
      escalated: true,
    }).catch(() => {});
  }

  res.json(updated);
});

// ── Satisfaction Rating (CSAT 1..5 by Requester) ─────────────────────────────
const SatisfactionSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

router.post("/support/tickets/:id/satisfaction", requireAuth, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const parsed = SatisfactionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  if (ticket.requesterId !== req.user!.id) {
    res.status(403).json({ error: "Only the ticket requester can submit a satisfaction rating." });
    return;
  }
  if (ticket.status !== "RESOLVED" && ticket.status !== "CLOSED") {
    res.status(400).json({ error: "Ratings are allowed once the ticket is RESOLVED or CLOSED." });
    return;
  }

  const [existing] = await db.select().from(supportSatisfactionTable).where(eq(supportSatisfactionTable.ticketId, ticket.id));
  if (existing) {
    res.status(409).json({ error: "Feedback already submitted for this ticket." });
    return;
  }

  const [saved] = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(supportSatisfactionTable)
      .values({
        ticketId: ticket.id,
        raterId: req.user!.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment?.trim() || null,
      })
      .returning();

    await tx.insert(supportAuditLogsTable).values({
      ticketId: ticket.id,
      actorId: req.user!.id,
      action: "SATISFACTION_RATED",
      metadata: { rating: parsed.data.rating },
    });
    return [row];
  });

  res.status(201).json(saved);
});

// ── AI Support Triage, Duplicate Detection & Reply Draft (Admin Only) ────────
router.post("/support/tickets/:id/ai-assist", requireAdmin, async (req, res): Promise<void> => {
  const ticketId = getParamId(req);
  if (!UUID_RE.test(ticketId)) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }
  const [ticket] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, ticketId));
  if (!ticket) {
    res.status(404).json({ error: "Ticket not found" });
    return;
  }

  const guard = await checkAiBudgetAndStop("SupportIntelligenceAgent", "support_triage", 0.05, req.user!.id);
  if (!guard.allowed) {
    res.status(402).json({ error: guard.reason });
    return;
  }

  const started = Date.now();
  const analysis = classifySupportTicketHeuristic({
    subject: ticket.subject,
    description: ticket.description,
    categoryCode: ticket.categoryCode,
    audience: ticket.requesterRole as "CUSTOMER" | "PARTNER",
  });

  // Duplicate complaint detection (same requester or same category in recent tickets)
  const potentialDuplicates = await db
    .select({
      id: supportTicketsTable.id,
      ticketNumber: supportTicketsTable.ticketNumber,
      subject: supportTicketsTable.subject,
      status: supportTicketsTable.status,
      createdAt: supportTicketsTable.createdAt,
    })
    .from(supportTicketsTable)
    .where(
      and(
        eq(supportTicketsTable.categoryCode, ticket.categoryCode),
        sql`${supportTicketsTable.id} <> ${ticket.id}`,
      ),
    )
    .orderBy(desc(supportTicketsTable.createdAt))
    .limit(5);

  await recordAiUsage({
    agentName: "SupportIntelligenceAgent",
    taskType: "ticket_triage_and_draft",
    provider: "deterministic_mock",
    model: "fitnex-support-triage-v1",
    promptTokens: 0,
    completionTokens: 0,
    estimatedCostInr: 0,
    durationMs: Date.now() - started,
    actorId: req.user!.id,
  });

  res.json({
    ...analysis,
    potentialDuplicates,
    humanOversightNotice: "AI drafts are advisory only. Human agents must review before sending or taking account/financial actions.",
  });
});

// ── Support Analytics & Agents Directory (Admin Only) ────────────────────────
router.get("/support/analytics", requireAdmin, async (_req, res): Promise<void> => {
  const allTickets = await db.select().from(supportTicketsTable);
  const satRows = await db.select().from(supportSatisfactionTable);
  const slaConfigs = await db.select().from(supportSlaConfigsTable);
  const agents = await db
    .select({ id: usersTable.id, fullName: usersTable.fullName, role: usersTable.role })
    .from(usersTable)
    .where(inArray(usersTable.role, ["ADMIN", "MARKETING"]));

  const openStatuses = new Set(["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_ON_REQUESTER", "ESCALATED"]);
  const totalTickets = allTickets.length;
  const openTickets = allTickets.filter((t) => openStatuses.has(t.status)).length;
  const unassignedTickets = allTickets.filter((t) => openStatuses.has(t.status) && !t.assignedToId).length;
  const urgentTickets = allTickets.filter((t) => openStatuses.has(t.status) && t.priority === "URGENT").length;
  const escalatedTickets = allTickets.filter((t) => t.status === "ESCALATED").length;
  const reopenedTickets = allTickets.filter((t) => t.reopenCount > 0).length;

  const firstRespTimes = allTickets
    .filter((t) => t.firstRespondedAt)
    .map((t) => (t.firstRespondedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const avgFirstResponseMinutes =
    firstRespTimes.length > 0 ? Math.round(firstRespTimes.reduce((a, b) => a + b, 0) / firstRespTimes.length) : null;

  const resolvedTimes = allTickets
    .filter((t) => t.resolvedAt)
    .map((t) => (t.resolvedAt!.getTime() - t.createdAt.getTime()) / 60000);
  const avgResolutionMinutes =
    resolvedTimes.length > 0 ? Math.round(resolvedTimes.reduce((a, b) => a + b, 0) / resolvedTimes.length) : null;

  const byCategory: Record<string, number> = {};
  const byAudience: Record<string, number> = { CUSTOMER: 0, PARTNER: 0 };
  const agentWorkloadMap: Record<string, { assigned: number; open: number }> = {};

  for (const t of allTickets) {
    byCategory[t.categoryCode] = (byCategory[t.categoryCode] ?? 0) + 1;
    byAudience[t.requesterRole] = (byAudience[t.requesterRole] ?? 0) + 1;
    if (t.assignedToId) {
      if (!agentWorkloadMap[t.assignedToId]) agentWorkloadMap[t.assignedToId] = { assigned: 0, open: 0 };
      agentWorkloadMap[t.assignedToId].assigned += 1;
      if (openStatuses.has(t.status)) agentWorkloadMap[t.assignedToId].open += 1;
    }
  }

  const avgSatisfaction =
    satRows.length > 0 ? Number((satRows.reduce((s, r) => s + r.rating, 0) / satRows.length).toFixed(2)) : null;

  res.json({
    summary: {
      totalTickets,
      openTickets,
      unassignedTickets,
      urgentTickets,
      escalatedTickets,
      reopenedTickets,
      avgFirstResponseMinutes,
      avgResolutionMinutes,
      avgSatisfaction,
      satisfactionCount: satRows.length,
    },
    byCategory,
    byAudience,
    agentWorkload: agents.map((a) => ({
      agentId: a.id,
      fullName: a.fullName,
      assigned: agentWorkloadMap[a.id]?.assigned ?? 0,
      open: agentWorkloadMap[a.id]?.open ?? 0,
    })),
    slaConfigs,
  });
});

// ── Admin-Configurable SLA Targets (No fabricated SLA guarantees) ────────────
const SlaConfigSchema = z.object({
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
  firstResponseMinutes: z.number().int().positive().nullable(),
  resolutionMinutes: z.number().int().positive().nullable(),
});

router.put("/support/sla-config", requireAdmin, async (req, res): Promise<void> => {
  const parsed = SlaConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(supportSlaConfigsTable)
    .where(eq(supportSlaConfigsTable.priority, parsed.data.priority));

  if (existing) {
    const [updated] = await db
      .update(supportSlaConfigsTable)
      .set({
        firstResponseMinutes: parsed.data.firstResponseMinutes,
        resolutionMinutes: parsed.data.resolutionMinutes,
        updatedById: req.user!.id,
        updatedAt: new Date(),
      })
      .where(eq(supportSlaConfigsTable.id, existing.id))
      .returning();
    res.json(updated);
    return;
  }

  const [created] = await db
    .insert(supportSlaConfigsTable)
    .values({
      priority: parsed.data.priority,
      firstResponseMinutes: parsed.data.firstResponseMinutes,
      resolutionMinutes: parsed.data.resolutionMinutes,
      updatedById: req.user!.id,
    })
    .returning();
  res.status(201).json(created);
});

export default router;
