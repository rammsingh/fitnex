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

const FROM = process.env.SMTP_FROM ?? "noreply@fitbharat.in";
const APP_URL = process.env.APP_URL ?? "https://fitbharat.replit.app";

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
    <h1>🏋️ Join FitBharat — RKS GYM Network</h1>
    <p>India's first unified fitness pass platform</p>
  </div>
  <div class="body">
    <p>Dear ${lead.contactName ?? `Team ${lead.name}`},</p>
    <p>We'd love to welcome <strong>${lead.name}</strong> (${typeName} · ${lead.city}) to the FitBharat network — India's growing credit-based fitness aggregator.</p>

    <div class="highlight">
      <strong>💡 What is the Bharat Credit model?</strong><br>
      Users buy Bharat Credits (₹1 = 1 Credit) once and spend them across any partner facility. No monthly contracts, no app friction — just walk in and check in.
    </div>

    <p><strong>Why partner with us?</strong></p>
    <div class="benefit"><span class="benefit-icon">📈</span><div>Get discovered by thousands of FitBharat users searching for facilities near them</div></div>
    <div class="benefit"><span class="benefit-icon">💳</span><div>Guaranteed credit settlements — we pay you for every booking, no chargebacks</div></div>
    <div class="benefit"><span class="benefit-icon">📊</span><div>Real-time analytics dashboard — track bookings, occupancy, and earnings</div></div>
    <div class="benefit"><span class="benefit-icon">🔖</span><div>Zero upfront cost — free to join, we earn only when you earn</div></div>
    <div class="benefit"><span class="benefit-icon">🗺️</span><div>Map-based discovery — your facility pinned on our live location map</div></div>

    <div class="cta">
      <a href="${joinLink}">Join FitBharat Now →</a>
    </div>

    <p style="font-size:13px; color:#666;">This exclusive link is for <strong>${lead.name}</strong> at ${lead.address}, ${lead.city} - ${lead.pincode}. Complete the form in under 2 minutes and our team will verify your listing within 24 hours.</p>
  </div>
  <div class="footer">
    FitBharat · RKS Global · sales@rksglobal.co.in<br>
    You're receiving this because your facility was identified as a great fit for our network.
  </div>
</div>
</body>
</html>`;

  await send({
    to: lead.contactEmail ?? undefined,
    subject: `🏋️ Partner Invitation: Join FitBharat's Bharat Credit Network — ${lead.name}`,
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
    <div class="alert">A new facility has submitted a partnership request via FitBharat.</div>
    <table>
      <tr><td>Facility Name</td><td>${reg.facilityName}</td></tr>
      <tr><td>Type</td><td>${typeName}</td></tr>
      <tr><td>Owner / Contact</td><td>${reg.ownerName}</td></tr>
      <tr><td>Email</td><td>${reg.email}</td></tr>
      <tr><td>Phone</td><td>${reg.phone}</td></tr>
      <tr><td>Address</td><td>${reg.address}</td></tr>
      <tr><td>City</td><td>${reg.city}</td></tr>
      <tr><td>Pin Code</td><td>${reg.pincode}</td></tr>
      ${reg.refLeadId ? `<tr><td>Ref Lead ID</td><td>${reg.refLeadId}</td></tr>` : ""}
    </table>
    <p style="margin-top:24px; font-size:13px; color:#666;">Please verify and onboard this facility in the Admin → Partner Hub within 24 hours.</p>
  </div>
  <div class="footer">FitBharat · Automated Sales Alert · Do not reply</div>
</div>
</body>
</html>`;

  await send({
    to: "sales@rksglobal.co.in",
    subject: `🔔 New Partner Registration: ${reg.facilityName} (${typeName} · ${reg.city})`,
    html,
  });
}
