/**
 * OSM Data Sync & Query Routes
 *
 * GET  /api/osm/facilities            – query by pincode, type, city
 * GET  /api/osm/facilities/nearby     – geo-radius search
 * POST /api/sync-data                 – trigger full OSM ingestion (admin)
 * POST /api/facility/update-owner     – manually set owner_name / phone
 */

import { Router, type IRouter } from "express";
import { eq, sql, and, isNotNull, ilike, or, desc } from "drizzle-orm";
import dns from "node:dns/promises";
import net from "node:net";
import { z } from "zod";
import { db, osmLocationsTable, facilitiesTable, leadsTable, usersTable } from "@workspace/db";
import { requireRole } from "../middlewares/session";
import { triggerOsmSync } from "../services/osmIngestion";

const router: IRouter = Router();

export type DirectoryRelationshipStatus = "ONBOARDED_PARTNER" | "LEAD" | "NEW_PROSPECT";

function normalizeMatchText(value: string | null | undefined): string {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeCityText(value: string | null | undefined): string {
  const c = normalizeMatchText(value);
  return c === "newdelhi" ? "delhi" : c;
}

function lastTenDigits(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : "";
}

function citiesCompatible(
  aCity: string | null | undefined,
  bCity: string | null | undefined,
  bAddress?: string | null,
): boolean {
  const ca = normalizeCityText(aCity);
  const cb = normalizeCityText(bCity);
  if (!ca || !cb) return true;
  if (ca === cb || ca.includes(cb) || cb.includes(ca)) return true;
  const addrNorm = normalizeCityText(bAddress);
  return Boolean(addrNorm && addrNorm.includes(ca));
}

// ─── GET /api/osm/facilities ─────────────────────────────────────────────────
// Query params: pincode, type (GYM|YOGA|CLUB|ALL), city, verified, partnerStatus, limit

const FacilitiesQuerySchema = z.object({
  pincode:       z.string().optional(),
  q:             z.string().optional(),
  source:        z.string().optional(),
  type:          z.enum(["GYM", "YOGA", "CLUB", "ALL"]).default("ALL"),
  city:          z.string().optional(),
  verified:      z.coerce.boolean().optional(),
  partnerStatus: z.enum(["ALL", "NEW_PROSPECT", "LEAD", "ONBOARDED_PARTNER"]).default("ALL"),
  limit:         z.coerce.number().int().min(1).max(200).default(50),
  offset:        z.coerce.number().int().min(0).default(0),
});

router.get("/osm/facilities", async (req, res): Promise<void> => {
  const parsed = FacilitiesQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { pincode, q, source, type, city, verified, partnerStatus, limit, offset } = parsed.data;
  const privileged = Boolean(req.user && (req.user.isSuperAdmin || req.user.role === "ADMIN" || req.user.role === "MARKETING"));

  const conditions = [];
  if (pincode)             conditions.push(eq(osmLocationsTable.pincode, pincode));
  if (type !== "ALL")      conditions.push(eq(osmLocationsTable.type, type));
  if (city)                conditions.push(sql`LOWER(${osmLocationsTable.city}) = LOWER(${city})`);
  if (source && source !== "ALL") conditions.push(sql`LOWER(${osmLocationsTable.source}) = LOWER(${source})`);
  if (verified !== undefined) conditions.push(eq(osmLocationsTable.verified, verified));
  if (q && q.trim()) {
    const pattern = `%${q.trim()}%`;
    conditions.push(
      or(
        ilike(osmLocationsTable.name, pattern),
        ilike(osmLocationsTable.city, pattern),
        ilike(osmLocationsTable.address, pattern),
        ilike(osmLocationsTable.pincode, pattern),
      ),
    );
  }

  const whereClause = conditions.length ? and(...conditions) : undefined;
  const selectFields = {
    id:        osmLocationsTable.id,
    name:      osmLocationsTable.name,
    type:      osmLocationsTable.type,
    city:      osmLocationsTable.city,
    region:    osmLocationsTable.region,
    address:   osmLocationsTable.address,
    pincode:   osmLocationsTable.pincode,
    phone:     osmLocationsTable.phone,
    email:     osmLocationsTable.email,
    website:   osmLocationsTable.website,
    ownerName: osmLocationsTable.ownerName,
    source:    osmLocationsTable.source,
    verified:  osmLocationsTable.verified,
    lat:       osmLocationsTable.latitude,
    lng:       osmLocationsTable.longitude,
  };

  try {
    if (!privileged) {
      const [rows, countRows] = await Promise.all([
        db
          .select(selectFields)
          .from(osmLocationsTable)
          .where(whereClause)
          .orderBy(osmLocationsTable.name)
          .limit(limit)
          .offset(offset),
        db
          .select({ totalCount: sql<number>`count(*)::int` })
          .from(osmLocationsTable)
          .where(whereClause),
      ]);

      const sanitized = rows.map((r) => ({ ...r, phone: null, email: null, ownerName: null }));
      res.json({
        total: sanitized.length,
        totalCount: countRows[0]?.totalCount ?? sanitized.length,
        offset,
        results: sanitized,
      });
      return;
    }

    const [facilities, leads] = await Promise.all([
      db
        .select({
          id:      facilitiesTable.id,
          name:    facilitiesTable.name,
          city:    facilitiesTable.city,
          address: facilitiesTable.address,
        })
        .from(facilitiesTable),
      db
        .select({
          id:           leadsTable.id,
          name:         leadsTable.name,
          city:         leadsTable.city,
          address:      leadsTable.address,
          pincode:      leadsTable.pincode,
          status:       leadsTable.status,
          contactEmail: leadsTable.contactEmail,
          contactPhone: leadsTable.contactPhone,
          contactName:  leadsTable.contactName,
        })
        .from(leadsTable),
    ]);

    const facilityByName = new Map<string, typeof facilities>();
    for (const f of facilities) {
      const key = normalizeMatchText(f.name);
      if (!key) continue;
      const list = facilityByName.get(key) ?? [];
      list.push(f);
      facilityByName.set(key, list);
    }

    const leadByName = new Map<string, typeof leads>();
    const leadByPhone = new Map<string, (typeof leads)[number]>();
    for (const l of leads) {
      const key = normalizeMatchText(l.name);
      if (key) {
        const list = leadByName.get(key) ?? [];
        list.push(l);
        leadByName.set(key, list);
      }
      const p10 = lastTenDigits(l.contactPhone);
      if (p10) leadByPhone.set(p10, l);
    }

    const enrichRow = <T extends {
      name: string;
      city: string;
      address: string | null;
      pincode: string | null;
      phone: string | null;
      email: string | null;
      ownerName: string | null;
    }>(row: T) => {
      const nameKey = normalizeMatchText(row.name);
      const matchedFacility = (facilityByName.get(nameKey) ?? []).find((f) =>
        citiesCompatible(f.city, row.city, row.address)
      );

      const p10 = lastTenDigits(row.phone);
      const leadByExactName = (leadByName.get(nameKey) ?? []).find((l) =>
        (row.pincode && l.pincode === row.pincode) ||
        citiesCompatible(l.city, row.city, row.address) ||
        (p10 && lastTenDigits(l.contactPhone) === p10)
      );
      const matchedLead = leadByExactName ?? (p10 ? leadByPhone.get(p10) : undefined);

      const relationshipStatus: DirectoryRelationshipStatus = matchedFacility || matchedLead?.status === "REGISTERED"
        ? "ONBOARDED_PARTNER"
        : matchedLead
          ? "LEAD"
          : "NEW_PROSPECT";

      return {
        ...row,
        phone:               (row.phone && row.phone.trim()) || matchedLead?.contactPhone || null,
        email:               (row.email && row.email.trim()) || matchedLead?.contactEmail || null,
        ownerName:           row.ownerName || matchedLead?.contactName || null,
        relationshipStatus,
        onboardedFacilityId: matchedFacility?.id ?? null,
        leadId:              matchedLead?.id ?? null,
        leadStatus:          matchedLead?.status ?? null,
        leadEmail:           (row.email && row.email.trim()) || matchedLead?.contactEmail || null,
      };
    };

    if (partnerStatus === "ALL") {
      const [rows, countRows] = await Promise.all([
        db
          .select(selectFields)
          .from(osmLocationsTable)
          .where(whereClause)
          .orderBy(osmLocationsTable.name)
          .limit(limit)
          .offset(offset),
        db
          .select({ totalCount: sql<number>`count(*)::int` })
          .from(osmLocationsTable)
          .where(whereClause),
      ]);

      const enriched = rows.map(enrichRow);
      res.json({
        total: enriched.length,
        totalCount: countRows[0]?.totalCount ?? enriched.length,
        offset,
        summaryCounts: {
          onboardedPartners: facilities.length,
          crmLeads: leads.length,
        },
        results: enriched,
      });
      return;
    }

    const allMatchingRows = await db
      .select(selectFields)
      .from(osmLocationsTable)
      .where(whereClause)
      .orderBy(osmLocationsTable.name);

    const filtered = allMatchingRows
      .map(enrichRow)
      .filter((r) => r.relationshipStatus === partnerStatus);

    const paged = filtered.slice(offset, offset + limit);
    res.json({
      total: paged.length,
      totalCount: filtered.length,
      offset,
      summaryCounts: {
        onboardedPartners: facilities.length,
        crmLeads: leads.length,
      },
      results: paged,
    });
  } catch (err) {
    req.log.error({ err }, "osm/facilities query error");
    res.status(500).json({ error: "Failed to query facilities" });
  }
});

// ─── GET /api/osm/partners ───────────────────────────────────────────────────
// Returns all active onboarded FitNex facilities joined with owner contact info

const PartnersQuerySchema = z.object({
  q:    z.string().optional(),
  type: z.enum(["GYM", "YOGA", "CLUB", "ALL"]).default("ALL"),
});

router.get("/osm/partners", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const parsed = PartnersQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { q, type } = parsed.data;
  const conditions = [];
  if (type !== "ALL") conditions.push(eq(facilitiesTable.type, type));
  if (q && q.trim()) {
    const pattern = `%${q.trim()}%`;
    conditions.push(
      or(
        ilike(facilitiesTable.name, pattern),
        ilike(facilitiesTable.city, pattern),
        ilike(facilitiesTable.address, pattern),
      ),
    );
  }

  try {
    const rows = await db
      .select({
        id:             facilitiesTable.id,
        name:           facilitiesTable.name,
        type:           facilitiesTable.type,
        address:        facilitiesTable.address,
        city:           facilitiesTable.city,
        baseCreditCost: facilitiesTable.baseCreditCost,
        rating:         facilitiesTable.rating,
        createdAt:      facilitiesTable.createdAt,
        ownerId:        facilitiesTable.ownerId,
        ownerName:      usersTable.fullName,
        ownerPhone:     usersTable.phone,
        ownerEmail:     usersTable.email,
      })
      .from(facilitiesTable)
      .leftJoin(usersTable, eq(facilitiesTable.ownerId, usersTable.id))
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(facilitiesTable.createdAt));

    res.json({
      total: rows.length,
      results: rows,
    });
  } catch (err) {
    req.log.error({ err }, "osm/partners query error");
    res.status(500).json({ error: "Failed to query onboarded partners" });
  }
});

// ─── GET /api/osm/facilities/nearby ─────────────────────────────────────────
// Query params: lat (required), lng (required), radius (km, default 5), type, limit

const NearbyQuerySchema = z.object({
  lat:    z.coerce.number(),
  lng:    z.coerce.number(),
  radius: z.coerce.number().positive().max(50).default(5),
  type:   z.enum(["GYM", "YOGA", "CLUB", "ALL"]).default("ALL"),
  limit:  z.coerce.number().int().min(1).max(100).default(30),
});

router.get("/osm/facilities/nearby", async (req, res): Promise<void> => {
  const parsed = NearbyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { lat, lng, radius, type, limit } = parsed.data;

  const distanceExpr = sql<number>`
    6371.0 * 2 * ASIN(
      SQRT(
        POWER(SIN(RADIANS(${osmLocationsTable.latitude} - ${lat}) / 2), 2)
        + COS(RADIANS(${lat}))
          * COS(RADIANS(${osmLocationsTable.latitude}))
          * POWER(SIN(RADIANS(${osmLocationsTable.longitude} - ${lng}) / 2), 2)
      )
    )
  `;

  const typeCondition =
    type === "ALL" ? sql`1=1` : sql`${osmLocationsTable.type} = ${type}`;

  try {
    const results = await db
      .select({
        id:        osmLocationsTable.id,
        name:      osmLocationsTable.name,
        type:      osmLocationsTable.type,
        city:      osmLocationsTable.city,
        region:    osmLocationsTable.region,
        address:   osmLocationsTable.address,
        pincode:   osmLocationsTable.pincode,
        phone:     osmLocationsTable.phone,
        ownerName: osmLocationsTable.ownerName,
        verified:  osmLocationsTable.verified,
        lat:       osmLocationsTable.latitude,
        lng:       osmLocationsTable.longitude,
        distanceKm: distanceExpr,
      })
      .from(osmLocationsTable)
      .where(sql`${distanceExpr} <= ${radius} AND ${typeCondition}`)
      .orderBy(distanceExpr)
      .limit(limit);

    res.json({ total: results.length, radiusKm: radius, results });
  } catch (err) {
    req.log.error({ err }, "osm/facilities/nearby query error");
    res.status(500).json({ error: "Failed to query nearby facilities" });
  }
});

// ─── POST /api/sync-data ─────────────────────────────────────────────────────
// Admin-only: trigger a full OSM ingestion run in the background

router.post("/sync-data", requireRole(["ADMIN"]), async (req, res): Promise<void> => {
  res.json({ ok: true, message: "OSM data sync started in background" });

  // Fire and forget — logs go to server stdout
  triggerOsmSync().catch((err) => {
    req.log.error({ err }, "Background OSM sync failed");
  });
});

// ─── POST /api/facility/update-owner ────────────────────────────────────────
// Update owner_name (and optionally phone) on an osm_locations record.

const UpdateOwnerSchema = z.object({
  id:        z.coerce.number().int(),
  ownerName: z.string().min(1).optional(),
  phone:     z.string().optional(),
  email:     z.string().email().optional(),
  website:   z.string().optional(),
});

router.post("/facility/update-owner", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const parsed = UpdateOwnerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { id, ownerName, phone, email, website } = parsed.data;

  try {
    const updateFields: Partial<typeof osmLocationsTable.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (ownerName !== undefined) updateFields.ownerName = ownerName;
    if (phone !== undefined) updateFields.phone = phone;
    if (email !== undefined) updateFields.email = email.trim().toLowerCase();
    if (website !== undefined) updateFields.website = website.trim();

    const [updated] = await db
      .update(osmLocationsTable)
      .set(updateFields)
      .where(eq(osmLocationsTable.id, id))
      .returning({
        id: osmLocationsTable.id,
        name: osmLocationsTable.name,
        ownerName: osmLocationsTable.ownerName,
        phone: osmLocationsTable.phone,
        email: osmLocationsTable.email,
        website: osmLocationsTable.website,
      });

    if (!updated) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    res.json({ ok: true, updated });
  } catch (err) {
    req.log.error({ err }, "facility/update-owner error");
    res.status(500).json({ error: "Failed to update owner" });
  }
});

// ─── SSRF-Safe Public Website Email Extractor + Contact Enrichment ───────────

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === "::1" || low === "::" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80")) return true;
    if (low.startsWith("::ffff:")) return isPrivateOrReservedIp(low.slice(7));
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL | null> {
  const candidate = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
  let u: URL;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
  if (net.isIP(host)) {
    return isPrivateOrReservedIp(host) ? null : u;
  }
  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

const IGNORED_EMAIL_DOMAINS = new Set([
  "example.com", "example.org", "sentry.io", "wixpress.com", "wordpress.com",
  "w3.org", "schema.org", "googleapis.com", "cloudflare.com", "domain.com",
]);

function extractEmailsFromHtml(html: string): string[] {
  const found = new Set<string>();
  const mailtoMatches = html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12})/gi);
  for (const m of mailtoMatches) {
    if (m[1]) found.add(m[1].toLowerCase());
  }
  const textMatches = html.matchAll(/\b([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12})\b/g);
  for (const m of textMatches) {
    if (m[1]) found.add(m[1].toLowerCase());
  }
  return [...found].filter((addr) => {
    const [local, domain] = addr.split("@");
    if (!local || !domain) return false;
    if (IGNORED_EMAIL_DOMAINS.has(domain)) return false;
    if (/\.(png|jpg|jpeg|gif|webp|svg|css|js|woff|woff2|ico)$/i.test(addr)) return false;
    if (local.startsWith("noreply") || local.startsWith("no-reply")) return false;
    return domain.includes(".");
  });
}

async function fetchPublicWebsiteEmails(rawWebsite: string): Promise<{ email: string | null; checkedUrls: string[] }> {
  const checkedUrls: string[] = [];
  const rootUrl = await assertPublicHttpUrl(rawWebsite);
  if (!rootUrl) return { email: null, checkedUrls };

  const candidates = [rootUrl.toString()];
  if (rootUrl.pathname === "/" || rootUrl.pathname === "") {
    candidates.push(new URL("/contact", rootUrl.origin).toString());
    candidates.push(new URL("/contact-us", rootUrl.origin).toString());
  }

  for (const targetUrl of candidates) {
    try {
      const checked = await assertPublicHttpUrl(targetUrl);
      if (!checked) continue;
      checkedUrls.push(checked.toString());
      const resp = await fetch(checked.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(5000),
        headers: {
          "User-Agent": "FitNexPartnerVerificationBot/1.0 (+https://fitnex.co.in)",
          "Accept": "text/html,application/xhtml+xml",
        },
      });
      if (!resp.ok) continue;
      const buf = await resp.arrayBuffer();
      const html = Buffer.from(buf.slice(0, 400_000)).toString("utf8");
      const emails = extractEmailsFromHtml(html);
      if (emails.length > 0) {
        return { email: emails[0], checkedUrls };
      }
    } catch {
      // Ignore unreachable websites / timeouts gracefully
    }
  }
  return { email: null, checkedUrls };
}

const SaveContactsSchema = z.object({
  items: z.array(z.object({
    osmId:     z.coerce.number().int().optional(),
    leadId:    z.string().uuid().optional(),
    email:     z.string().email().optional().or(z.literal("")),
    phone:     z.string().optional(),
    ownerName: z.string().optional(),
    website:   z.string().optional(),
  })).min(1).max(50),
});

router.post("/osm/save-contacts", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const parsed = SaveContactsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let savedCount = 0;
  try {
    for (const item of parsed.data.items) {
      const cleanEmail   = item.email?.trim().toLowerCase();
      const cleanPhone   = item.phone?.trim();
      const cleanOwner   = item.ownerName?.trim();
      const cleanWebsite = item.website?.trim();

      if (item.osmId !== undefined) {
        const patch: Partial<typeof osmLocationsTable.$inferInsert> = { updatedAt: new Date() };
        if (cleanEmail)   patch.email = cleanEmail;
        if (cleanPhone)   patch.phone = cleanPhone;
        if (cleanOwner)   patch.ownerName = cleanOwner;
        if (cleanWebsite) patch.website = cleanWebsite;
        if (Object.keys(patch).length > 1) {
          await db.update(osmLocationsTable).set(patch).where(eq(osmLocationsTable.id, item.osmId));
          savedCount++;
        }
      }

      if (item.leadId) {
        const leadPatch: Partial<typeof leadsTable.$inferInsert> = {};
        if (cleanEmail) leadPatch.contactEmail = cleanEmail;
        if (cleanPhone) leadPatch.contactPhone = cleanPhone;
        if (cleanOwner) leadPatch.contactName  = cleanOwner;
        if (Object.keys(leadPatch).length > 0) {
          await db.update(leadsTable).set(leadPatch).where(eq(leadsTable.id, item.leadId));
          if (item.osmId === undefined) savedCount++;
        }
      }
    }

    res.json({ ok: true, savedCount });
  } catch (err) {
    req.log.error({ err }, "osm/save-contacts error");
    res.status(500).json({ error: "Failed to save contact details" });
  }
});

const EnrichContactSchema = z.object({
  osmId:   z.coerce.number().int().optional(),
  leadId:  z.string().uuid().optional(),
  name:    z.string().min(1),
  city:    z.string().optional().default(""),
  pincode: z.string().optional().default(""),
  website: z.string().optional(),
  lat:     z.coerce.number().optional(),
  lng:     z.coerce.number().optional(),
});

router.post("/osm/enrich-contact", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const parsed = EnrichContactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { osmId, leadId, name, city, pincode } = parsed.data;
  let website = parsed.data.website?.trim() || "";
  let email: string | null = null;
  let phone: string | null = null;
  let lat = parsed.data.lat;
  let lng = parsed.data.lng;
  const sourcesChecked: string[] = [];

  if (osmId !== undefined) {
    const [existing] = await db
      .select({
        email:     osmLocationsTable.email,
        phone:     osmLocationsTable.phone,
        website:   osmLocationsTable.website,
        latitude:  osmLocationsTable.latitude,
        longitude: osmLocationsTable.longitude,
      })
      .from(osmLocationsTable)
      .where(eq(osmLocationsTable.id, osmId));

    if (existing) {
      if (existing.email?.trim()) email = existing.email.trim();
      if (existing.phone?.trim()) phone = existing.phone.trim();
      if (!website && existing.website?.trim()) website = existing.website.trim();
      if (lat === undefined) lat = existing.latitude;
      if (lng === undefined) lng = existing.longitude;
    }
  }

  // 1. Live OpenStreetMap Overpass lookup for contact:email / website / phone tags
  if (!email && lat !== undefined && lng !== undefined && Number.isFinite(lat) && Number.isFinite(lng)) {
    try {
      sourcesChecked.push("OpenStreetMap Overpass");
      const query = `[out:json][timeout:6];(node(around:200,${lat},${lng})["name"];way(around:200,${lat},${lng})["name"];);out tags center 10;`;
      const ovResp = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (ovResp.ok) {
        const ovData = (await ovResp.json()) as { elements?: Array<{ tags?: Record<string, string> }> };
        const normTarget = normalizeMatchText(name);
        for (const el of ovData.elements ?? []) {
          const tags = el.tags ?? {};
          const elName = normalizeMatchText(tags.name);
          if (!elName || (!elName.includes(normTarget) && !normTarget.includes(elName))) continue;
          const tagEmail = tags["contact:email"] || tags.email;
          const tagSite  = tags["contact:website"] || tags.website || tags.url;
          const tagPhone = tags["contact:phone"] || tags.phone;
          if (tagEmail && !email) email = tagEmail.trim().toLowerCase();
          if (tagSite && !website) website = tagSite.trim();
          if (tagPhone && !phone) phone = tagPhone.trim();
        }
      }
    } catch {
      // Non-fatal if Overpass is rate-limited
    }
  }

  // 2. Google Places Text Search API (only when GOOGLE_PLACES_API_KEY is configured)
  const googlePlacesConfigured = Boolean(process.env.GOOGLE_PLACES_API_KEY);
  if (googlePlacesConfigured && (!website || !phone)) {
    try {
      sourcesChecked.push("Google Places API");
      const gpResp = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY!,
          "X-Goog-FieldMask": "places.displayName,places.websiteUri,places.nationalPhoneNumber",
        },
        body: JSON.stringify({
          textQuery: `${name} ${city} ${pincode}`.trim(),
          maxResultCount: 1,
        }),
      });
      if (gpResp.ok) {
        const gpData = (await gpResp.json()) as {
          places?: Array<{ websiteUri?: string; nationalPhoneNumber?: string }>;
        };
        const first = gpData.places?.[0];
        if (first?.websiteUri && !website) website = first.websiteUri;
        if (first?.nationalPhoneNumber && !phone) phone = first.nationalPhoneNumber;
      }
    } catch {
      // Non-fatal if Google Places lookup errors
    }
  }

  // 3. SSRF-safe public website HTML email extraction
  if (!email && website) {
    sourcesChecked.push("Official Website");
    const extracted = await fetchPublicWebsiteEmails(website);
    if (extracted.email) email = extracted.email;
  }

  // Persist discovered fields back to PostgreSQL
  if (osmId !== undefined && (email || website || phone)) {
    const patch: Partial<typeof osmLocationsTable.$inferInsert> = { updatedAt: new Date() };
    if (email)   patch.email   = email;
    if (website) patch.website = website;
    if (phone)   patch.phone   = phone;
    await db.update(osmLocationsTable).set(patch).where(eq(osmLocationsTable.id, osmId));
  }
  if (leadId && (email || phone)) {
    const leadPatch: Partial<typeof leadsTable.$inferInsert> = {};
    if (email) leadPatch.contactEmail = email;
    if (phone) leadPatch.contactPhone = phone;
    await db.update(leadsTable).set(leadPatch).where(eq(leadsTable.id, leadId));
  }

  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`"${name}" ${city} email contact`.trim())}`;
  const googleMapsUrl   = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city} ${pincode}`.trim())}`;

  res.json({
    ok: true,
    email,
    phone,
    website: website || null,
    sourcesChecked,
    googlePlacesConfigured,
    googleSearchUrl,
    googleMapsUrl,
  });
});

// ─── POST /api/facility/mark-verified ───────────────────────────────────────
// Admin: toggle verified flag

const VerifySchema = z.object({
  id:       z.coerce.number().int(),
  verified: z.boolean().default(true),
});

router.post("/facility/mark-verified", requireRole(["ADMIN"]), async (req, res): Promise<void> => {
  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { id, verified } = parsed.data;

  try {
    const [updated] = await db
      .update(osmLocationsTable)
      .set({ verified, updatedAt: new Date() })
      .where(eq(osmLocationsTable.id, id))
      .returning({ id: osmLocationsTable.id, name: osmLocationsTable.name, verified: osmLocationsTable.verified });

    if (!updated) {
      res.status(404).json({ error: "Facility not found" });
      return;
    }

    res.json({ ok: true, updated });
  } catch (err) {
    req.log.error({ err }, "facility/mark-verified error");
    res.status(500).json({ error: "Failed to update verified flag" });
  }
});

// ─── GET /api/osm/cities ─────────────────────────────────────────────────────
// Returns distinct city names with facility count, sorted by count desc

router.get("/osm/cities", async (_req, res): Promise<void> => {
  try {
    const cities = await db
      .select({
        city:  osmLocationsTable.city,
        count: sql<number>`COUNT(*)`,
      })
      .from(osmLocationsTable)
      .where(sql`${osmLocationsTable.city} <> ''`)
      .groupBy(osmLocationsTable.city)
      .orderBy(sql`COUNT(*) DESC`, osmLocationsTable.city);

    res.json(cities);
  } catch (err) {
    res.status(500).json({ error: "Cities query failed" });
  }
});

// ─── GET /api/osm/stats ─────────────────────────────────────────────────────
// Pincode-level breakdown of facilities

router.get("/osm/stats", async (_req, res): Promise<void> => {
  try {
    const byRegion = await db
      .select({
        region:   osmLocationsTable.region,
        type:     osmLocationsTable.type,
        count:    sql<number>`COUNT(*)`,
        withPhone: sql<number>`SUM(CASE WHEN ${osmLocationsTable.phone} <> '' THEN 1 ELSE 0 END)`,
        withPincode: sql<number>`COUNT(${osmLocationsTable.pincode})`,
        verified: sql<number>`SUM(CASE WHEN ${osmLocationsTable.verified} THEN 1 ELSE 0 END)`,
      })
      .from(osmLocationsTable)
      .groupBy(osmLocationsTable.region, osmLocationsTable.type)
      .orderBy(osmLocationsTable.region, osmLocationsTable.type);

    const total = byRegion.reduce((s, r) => s + Number(r.count), 0);
    res.json({ total, breakdown: byRegion });
  } catch (err) {
    res.status(500).json({ error: "Stats query failed" });
  }
});

export default router;
