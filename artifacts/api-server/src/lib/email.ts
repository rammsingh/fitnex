import nodemailer from "nodemailer";
import { logger } from "./logger";

const SMTP_CONFIGURED = !!(
  process.env.SMTP_HOST &&
  process.env.SMTP_USER &&
  process.env.SMTP_PASS
);

const transporter = SMTP_CONFIGURED
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  : null;

const FROM = process.env.SMTP_FROM ?? "noreply@fitnex.co.in";
const APP_URL = process.env.APP_URL ?? "https://fitnex.co.in";

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function send(options: nodemailer.SendMailOptions): Promise<void> {
  if (!transporter) {
    logger.warn({ to: options.to, subject: options.subject }, "SMTP not configured — email skipped");
    logger.info({ emailBody: options.html }, "Email body (dev preview)");
    return;
  }
  await transporter.sendMail({ from: FROM, ...options });
}

export interface LeadInfo {
  id: string;
  name: string;
  type: string;
  address: string;
  city: string;
  pincode: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
}

export async function sendInviteEmail(lead: LeadInfo): Promise<void> {
  const joinLink = `${APP_URL}/partner-register?ref=${lead.id}`;
  const typeName = lead.type === "GYM" ? "Gym" : lead.type === "YOGA" ? "Yoga Studio" : "Club";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; color: #222; background: #f9f9f9; padding: 0; margin: 0; }
  .container { max-width: 600px; margin: 32px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 16px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #F4A261, #E76F51); color: #fff; padding: 32px 36px; }
  .header h1 { margin: 0 0 8px; font-size: 28px; }
  .header p { margin: 0; opacity: 0.9; font-size: 14px; }
  .body { padding: 36px; }
  .highlight { background: #FFF3E0; border-left: 4px solid #F4A261; padding: 16px 20px; border-radius: 0 8px 8px 0; margin: 20px 0; }
  .benefit { display: flex; align-items: flex-start; margin-bottom: 12px; }
  .benefit-icon { font-size: 20px; margin-right: 12px; flex-shrink: 0; }
  .cta { text-align: center; margin: 32px 0 20px; }
  .cta a { background: #E76F51; color: #fff; padding: 16px 40px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; display: inline-block; }
  .footer { background: #f4f4f4; padding: 20px 36px; font-size: 12px; color: #888; text-align: center; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🏋️ Join the Fitnex Network</h1>
    <p>India's first unified fitness pass platform</p>
  </div>
  <div class="body">
    <p>Dear ${escapeHtml(lead.contactName ?? `Team ${lead.name}`)},</p>
    <p>We'd love to welcome <strong>${escapeHtml(lead.name)}</strong> (${escapeHtml(typeName)} · ${escapeHtml(lead.city)}) to the Fitnex network — India's growing credit-based fitness aggregator.</p>

    <div class="highlight">
      <strong>💡 What is the Bharat Credit model?</strong><br>
      Users buy Bharat Credits (₹10 = 1 Credit) once and spend them across any partner facility. No monthly contracts, no app friction — just walk in and check in.
    </div>

    <p><strong>Why partner with us?</strong></p>
    <div class="benefit"><span class="benefit-icon">📈</span><div>Get discovered by thousands of Fitnex users searching for facilities near them</div></div>
    <div class="benefit"><span class="benefit-icon">💳</span><div>Guaranteed credit settlements — we pay you for every booking, no chargebacks</div></div>
    <div class="benefit"><span class="benefit-icon">📊</span><div>Real-time analytics dashboard — track bookings, occupancy, and earnings</div></div>
    <div class="benefit"><span class="benefit-icon">🔖</span><div>Zero upfront cost — free to join, we earn only when you earn</div></div>
    <div class="benefit"><span class="benefit-icon">🗺️</span><div>Map-based discovery — your facility pinned on our live location map</div></div>

    <div class="cta">
      <a href="${joinLink}">Join Fitnex Now →</a>
    </div>

    <p style="font-size:13px; color:#666;">This exclusive link is for <strong>${escapeHtml(lead.name)}</strong> at ${escapeHtml(lead.address)}, ${escapeHtml(lead.city)} - ${escapeHtml(lead.pincode)}. Complete the form in under 2 minutes and our team will verify your listing within 24 hours.</p>
  </div>
  <div class="footer">
    Fitnex · RKS Global · sales@rksglobal.co.in<br>
    You're receiving this because your facility was identified as a great fit for our network.
  </div>
</div>
</body>
</html>`;

  await send({
    to: lead.contactEmail ?? undefined,
    subject: `🏋️ Partner Invitation: Join Fitnex's Bharat Credit Network — ${lead.name}`,
    html,
  });
}

export interface RegistrationInfo {
  facilityName: string;
  ownerName: string;
  email: string;
  phone: string;
  type: string;
  address: string;
  city: string;
  pincode: string;
  refLeadId?: string;
}

export interface PromoEmailInfo {
  to: string;
  facilityName: string;
  facilityAddress?: string;
  ownerName?: string;
  city?: string;
  refId?: string;
  customSubject?: string;
  customBody?: string;
}

export async function sendPromoEmail(info: PromoEmailInfo): Promise<void> {
  const joinLink = info.refId
    ? `${APP_URL}/partner-register?ref=${info.refId}`
    : `${APP_URL}/partner-register`;

  const greeting = info.ownerName ? `Hi ${escapeHtml(info.ownerName)},` : "Hi Gym Manager,";
  const addressLine = info.facilityAddress
    ? `your facility at <strong>${escapeHtml(info.facilityAddress)}${info.city ? `, ${escapeHtml(info.city)}` : ""}</strong>`
    : `your facility`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; color: #222; background: #f9f9f9; padding: 0; margin: 0; }
  .container { max-width: 600px; margin: 32px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 16px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: #fff; padding: 32px 36px; }
  .header h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.3px; }
  .header p { margin: 0; opacity: 0.75; font-size: 13px; }
  .body { padding: 36px; line-height: 1.7; }
  .section-title { font-size: 16px; font-weight: bold; margin: 24px 0 12px; color: #1a1a2e; }
  .benefit { display: flex; align-items: flex-start; margin-bottom: 10px; gap: 10px; }
  .benefit-icon { font-size: 18px; flex-shrink: 0; margin-top: 2px; }
  .benefit-text { font-size: 14px; color: #444; }
  .highlight { background: #FFF8E1; border-left: 4px solid #F4A261; padding: 14px 18px; border-radius: 0 8px 8px 0; margin: 20px 0; font-size: 14px; }
  .cta { text-align: center; margin: 32px 0 20px; }
  .cta a { background: linear-gradient(135deg, #F4A261, #E76F51); color: #fff; padding: 16px 44px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px; display: inline-block; letter-spacing: 0.3px; }
  .footer { background: #f4f4f4; padding: 20px 36px; font-size: 12px; color: #888; text-align: center; border-top: 1px solid #eee; }
  .footer strong { color: #555; }
  p { margin: 0 0 14px; font-size: 14px; color: #333; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🚀 Boost your gym's reach with Fitnex</h1>
    <p>RKS Global AI Consulting · Enterprise Fitness Aggregator</p>
  </div>
  <div class="body">
    <p>${greeting}</p>
    <p>I hope you're having a high-energy week!</p>
    <p>I am reaching out from <strong>RKS Global AI Consulting</strong> regarding our latest platform, <strong>Fitnex</strong>. We are currently building an enterprise-scale fitness aggregator designed to bridge the gap between premium fitness centers and active enthusiasts in <strong>Delhi NCR, Mumbai, and Bengaluru</strong>.</p>

    <p class="section-title">Why partner with Fitnex?</p>
    <p>Our platform isn't just a directory — it's a <strong>growth engine</strong> for your facility. By joining our network, you benefit from:</p>

    <div class="benefit">
      <span class="benefit-icon">📍</span>
      <div class="benefit-text"><strong>Increased Footfall:</strong> We direct users looking for "Gym and Yoga clubs near me" straight to your doorstep.</div>
    </div>
    <div class="benefit">
      <span class="benefit-icon">💳</span>
      <div class="benefit-text"><strong>Seamless Management:</strong> Integrated vendor management and credit-based payout logic ensure you get paid accurately and on time.</div>
    </div>
    <div class="benefit">
      <span class="benefit-icon">🤖</span>
      <div class="benefit-text"><strong>AI-Driven Visibility:</strong> We leverage modern data architecture to ensure your facility stands out to the right demographic.</div>
    </div>

    <div class="highlight">
      As we refresh our global database this month, we would love to verify your facility's details — including ${addressLine} — to ensure our users can find you easily.
    </div>

    <p>Are you open to a brief <strong>5-minute chat</strong> next week to discuss how we can drive more members to your club?</p>

    <div class="cta">
      <a href="${joinLink}">Register as Partner →</a>
    </div>

    <p style="font-size:12px; color:#999; text-align:center; margin-top: 8px;">Click the button above to complete your free partner registration in under 2 minutes.</p>

    <p>Best regards,<br>
    <strong>The Fitnex Team</strong><br>
    Founder, RKS Global AI Consulting Pvt Ltd<br>
    <em>Empowering Fitness through AI &amp; Data</em><br>
    <a href="${APP_URL}" style="color:#E76F51;">${APP_URL}</a>
    </p>
  </div>
  <div class="footer">
    <strong>Fitnex · RKS Global AI Consulting Pvt Ltd</strong><br>
    sales@rksglobal.co.in · ${APP_URL}<br><br>
    You're receiving this because <strong>${escapeHtml(info.facilityName)}</strong> was identified as a great fit for our partner network.
    This is a one-time outreach from our business development team.
  </div>
</div>
</body>
</html>`;

  const bodyHtml = info.customBody
    ? (() => {
        const content = escapeHtml(info.customBody)
          .split("\n\n")
          .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
          .join("\n");
        return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; color: #222; background: #f9f9f9; padding: 0; margin: 0; }
  .container { max-width: 600px; margin: 32px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 16px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: #fff; padding: 32px 36px; }
  .header h1 { margin: 0 0 6px; font-size: 22px; letter-spacing: -0.3px; }
  .header p { margin: 0; opacity: 0.75; font-size: 13px; }
  .body { padding: 36px; line-height: 1.7; font-size: 14px; color: #333; }
  .body p { margin: 0 0 14px; }
  .footer { background: #f4f4f4; padding: 20px 36px; font-size: 12px; color: #888; text-align: center; border-top: 1px solid #eee; }
  .footer strong { color: #555; }
</style></head>
<body>
<div class="container">
  <div class="header">
    <h1>🚀 Fitnex</h1>
    <p>RKS Global AI Consulting · Enterprise Fitness Aggregator</p>
  </div>
  <div class="body">${content}</div>
  <div class="footer">
    <strong>Fitnex · RKS Global AI Consulting Pvt Ltd</strong><br>
    sales@rksglobal.co.in · ${APP_URL}
  </div>
</div>
</body>
</html>`;
      })()
    : html;

  await send({
    to:      info.to,
    subject: info.customSubject?.trim()
      ? info.customSubject.trim()
      : `Boost your gym's reach with Fitnex 🚀 — ${info.facilityName}`,
    html:    bodyHtml,
  });
}

export async function sendSalesAlert(reg: RegistrationInfo): Promise<void> {
  const typeName = reg.type === "GYM" ? "Gym" : reg.type === "YOGA" ? "Yoga Studio" : "Club";

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; color: #222; background: #f9f9f9; padding: 0; margin: 0; }
  .container { max-width: 600px; margin: 32px auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 16px rgba(0,0,0,0.08); }
  .header { background: #1a1a2e; color: #fff; padding: 24px 36px; }
  .header h1 { margin: 0; font-size: 22px; }
  .body { padding: 36px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  td { padding: 10px 14px; border-bottom: 1px solid #eee; font-size: 14px; }
  td:first-child { font-weight: bold; color: #555; width: 40%; }
  .alert { background: #E8F5E9; border-left: 4px solid #4CAF50; padding: 12px 16px; border-radius: 0 8px 8px 0; margin-bottom: 20px; font-weight: bold; color: #2e7d32; }
  .footer { background: #f4f4f4; padding: 16px 36px; font-size: 12px; color: #888; text-align: center; }
</style></head>
<body>
<div class="container">
  <div class="header"><h1>🔔 New Partner Registration — Action Required</h1></div>
  <div class="body">
    <div class="alert">A new facility has submitted a partnership request via Fitnex.</div>
    <table>
      <tr><td>Facility Name</td><td>${escapeHtml(reg.facilityName)}</td></tr>
      <tr><td>Type</td><td>${escapeHtml(typeName)}</td></tr>
      <tr><td>Owner / Contact</td><td>${escapeHtml(reg.ownerName)}</td></tr>
      <tr><td>Email</td><td>${escapeHtml(reg.email)}</td></tr>
      <tr><td>Phone</td><td>${escapeHtml(reg.phone)}</td></tr>
      <tr><td>Address</td><td>${escapeHtml(reg.address)}</td></tr>
      <tr><td>City</td><td>${escapeHtml(reg.city)}</td></tr>
      <tr><td>Pin Code</td><td>${escapeHtml(reg.pincode)}</td></tr>
      ${reg.refLeadId ? `<tr><td>Ref Lead ID</td><td>${reg.refLeadId}</td></tr>` : ""}
    </table>
    <p style="margin-top:24px; font-size:13px; color:#666;">Please verify and onboard this facility in the Admin → Partner Hub within 24 hours.</p>
  </div>
  <div class="footer">Fitnex · Automated Sales Alert · Do not reply</div>
</div>
</body>
</html>`;

  await send({
    to: "sales@rksglobal.co.in",
    subject: `🔔 New Partner Registration: ${reg.facilityName} (${typeName} · ${reg.city})`,
    html,
  });
}

export async function sendSupportEmail(opts: {
  to: string;
  ticketNumber: string;
  subject: string;
  heading: string;
  bodyText: string;
}): Promise<void> {
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family:Arial,sans-serif;background:#f7f7f9;padding:24px;color:#222;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:10px;padding:24px;border:1px solid #e5e7eb;">
    <div style="font-size:12px;color:#f97316;font-weight:bold;letter-spacing:0.05em;">FITNEX SUPPORT CENTRE</div>
    <h2 style="margin:8px 0 12px;">${escapeHtml(opts.heading)}</h2>
    <p style="font-size:13px;color:#555;">Ticket ID: <strong>${escapeHtml(opts.ticketNumber)}</strong></p>
    <p style="font-size:14px;line-height:1.5;">${escapeHtml(opts.bodyText)}</p>
    <hr style="border:none;border-top:1px solid #eee;margin:20px 0;" />
    <p style="font-size:12px;color:#888;">Track your ticket inside the Fitnex Support Centre (/support).</p>
  </div>
</body>
</html>`;

  await send({
    to: opts.to,
    subject: `[${opts.ticketNumber}] ${opts.subject}`,
    html,
  });
}
