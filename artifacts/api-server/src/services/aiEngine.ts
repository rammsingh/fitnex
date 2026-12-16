import OpenAI from "openai";
import { db, aiUsageLogsTable, marketingConfigTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { KNOWLEDGE_BASE_ENTRIES, type TicketPriority } from "../utils/supportEngine";

export type SupportedLanguage = "en" | "hi" | "hinglish";

export const AGENT_NAMES = [
  "MarketingStrategyAgent",
  "ContentGenerationAgent",
  "TrendResearchAgent",
  "CustomerSegmentationAgent",
  "CustomerRetentionAgent",
  "PartnerAcquisitionAgent",
  "OfferRecommendationAgent",
  "CampaignAnalyticsAgent",
  "CampaignOptimizationAgent",
  "MarketingComplianceAgent",
  "SupportIntelligenceAgent",
] as const;

export type AgentName = (typeof AGENT_NAMES)[number];

export interface AiBudgetGuardResult {
  allowed: boolean;
  reason?: string;
  config: {
    aiEnabled: boolean;
    humanApprovalRequired: boolean;
    emergencyStop: boolean;
    monthlyAiBudgetInr: number;
    maxCampaignBudgetInr: number;
    monthSpentInr: number;
    brandVoice: string;
  };
}

export async function getOrCreateMarketingConfig() {
  const [existing] = await db
    .select()
    .from(marketingConfigTable)
    .where(eq(marketingConfigTable.id, "default"));
  if (existing) return existing;

  const monthKey = new Date().toISOString().slice(0, 7);
  const [created] = await db
    .insert(marketingConfigTable)
    .values({
      id: "default",
      aiEnabled: true,
      humanApprovalRequired: true,
      emergencyStop: false,
      monthlyAiBudgetInr: 5000,
      maxCampaignBudgetInr: 25000,
      spendMonthKey: monthKey,
      monthSpentInr: 0,
      brandVoice: "Energetic, trustworthy Indian fitness pass",
    })
    .returning();
  return created;
}

export async function checkAiBudgetAndStop(
  agentName: AgentName,
  taskType: string,
  estimatedCostInr: number,
  actorId?: string,
): Promise<AiBudgetGuardResult> {
  const cfg = await getOrCreateMarketingConfig();
  if (cfg.emergencyStop || !cfg.aiEnabled) {
    await db.insert(aiUsageLogsTable).values({
      agentName,
      taskType,
      provider: "deterministic_mock",
      model: "policy-guard",
      estimatedCostInr: 0,
      status: "BLOCKED_EMERGENCY_STOP",
      actorId: actorId ?? null,
    });
    return {
      allowed: false,
      reason: cfg.emergencyStop
        ? "AI Emergency Stop is active. Resume in Budget & Controls before executing AI tasks."
        : "AI features are currently disabled in Marketing Configuration.",
      config: cfg,
    };
  }

  if (cfg.monthSpentInr + estimatedCostInr > cfg.monthlyAiBudgetInr) {
    await db.insert(aiUsageLogsTable).values({
      agentName,
      taskType,
      provider: "deterministic_mock",
      model: "budget-guard",
      estimatedCostInr: 0,
      status: "BLOCKED_BUDGET",
      actorId: actorId ?? null,
    });
    return {
      allowed: false,
      reason: `Monthly AI budget limit reached (${cfg.monthSpentInr.toFixed(2)} / ₹${cfg.monthlyAiBudgetInr}).`,
      config: cfg,
    };
  }

  return { allowed: true, config: cfg };
}

function getOpenAiClient(): OpenAI | null {
  const key = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  return new OpenAI({
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
    apiKey: key,
  });
}

export async function recordAiUsage(opts: {
  agentName: AgentName;
  taskType: string;
  provider: "openai" | "deterministic_mock";
  model: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostInr: number;
  durationMs: number;
  actorId?: string;
}) {
  await db.insert(aiUsageLogsTable).values({
    agentName: opts.agentName,
    taskType: opts.taskType,
    provider: opts.provider,
    model: opts.model,
    promptTokens: opts.promptTokens,
    completionTokens: opts.completionTokens,
    estimatedCostInr: opts.estimatedCostInr,
    status: "SUCCESS",
    durationMs: opts.durationMs,
    actorId: opts.actorId ?? null,
  });

  if (opts.estimatedCostInr > 0) {
    const cfg = await getOrCreateMarketingConfig();
    await db
      .update(marketingConfigTable)
      .set({
        monthSpentInr: Number((cfg.monthSpentInr + opts.estimatedCostInr).toFixed(4)),
        updatedAt: new Date(),
      })
      .where(eq(marketingConfigTable.id, "default"));
  }
}

export function generateDeterministicMarketingVariants(opts: {
  format: string;
  language: SupportedLanguage;
  gymName: string;
  city: string;
  goal: string;
  offer?: string;
  targetAudience: string;
  tone: string;
  brandVoice?: string;
}): { headline: string; variants: string[]; cta: string; complianceFlags: string[] } {
  const { format, language, gymName, city, offer, targetAudience } = opts;
  const offerText = offer?.trim() ? ` (${offer.trim()})` : "";
  const complianceFlags: string[] = [];

  if (/\bguaranteed\s+weight\s+loss|free\s+unlimited\s+credits\b/i.test(`${opts.goal} ${offer ?? ""}`)) {
    complianceFlags.push("Requires compliance review: avoid unverified medical or unlimited credit claims.");
  }

  let variants: string[];
  let headline: string;
  let cta: string;

  if (language === "hi") {
    headline = `${city} में ${gymName} — Fitnex के साथ आज ही वर्कआउट बुक करें${offerText}`;
    cta = "Fitnex पर स्लॉट बुक करें";
    variants = [
      `[${format.toUpperCase()} · हिन्दी] ${gymName}, ${city} में बिना लंबी मेंबरशिप के फिटनेस शुरू करें${offerText}। ₹10 = 1 भारत क्रेडिट। लक्ष्य: ${targetAudience}।`,
      `[${format.toUpperCase()} · हिन्दी] अपने नज़दीकी ${gymName} (${city}) में आज का स्लॉट चुनें और 30-सेकंड QR से तुरंत चेक-इन करें${offerText}।`,
      `[${format.toUpperCase()} · हिन्दी] ${targetAudience} के लिए खास: ${gymName}, ${city} में खाली स्लॉट पर स्मार्ट फिटनेस पास। अभी बुक करें!`,
    ];
  } else if (language === "hinglish") {
    headline = `${gymName}, ${city} — Pay-per-session workout on Fitnex${offerText}`;
    cta = "Abhi Slot Book Karein";
    variants = [
      `[${format.toUpperCase()} · Hinglish] ${city} walon, bina yearly contract ke ${gymName} join karo Fitnex ke saath${offerText}! Sirf ₹10/Credit mein smart QR check-in.`,
      `[${format.toUpperCase()} · Hinglish] ${targetAudience} ke liye best time! ${gymName} (${city}) ka slot abhi Fitnex app par live hai${offerText}.`,
      `[${format.toUpperCase()} · Hinglish] Workout miss mat karo — ${gymName} mein aaj ka session book karo, cancel anytime before check-in!`,
    ];
  } else {
    headline = `${gymName} in ${city} — Flexible Fitnex Passes${offerText}`;
    cta = "Book Session on Fitnex";
    variants = [
      `[${format.toUpperCase()}] Train at ${gymName}, ${city} with Bharat Credits (₹10 = 1 Cr) — zero annual lock-in${offerText}. Tailored for ${targetAudience}.`,
      `[${format.toUpperCase()}] Your fitness routine in ${city} is 1 tap away. Reserve a verified slot at ${gymName} and scan your rotating QR pass at the desk.`,
      `[${format.toUpperCase()}] Flexible workouts at ${gymName}, ${city}: goal — ${opts.goal}. Check live slot capacity on Fitnex before you step out.`,
    ];
  }

  return { headline, variants, cta, complianceFlags };
}

export async function runContentGenerationAgent(opts: {
  format: string;
  language: SupportedLanguage;
  gymName: string;
  city: string;
  goal: string;
  offer?: string;
  targetAudience: string;
  tone: string;
  creativeDirection?: string;
  actorId?: string;
}): Promise<{
  provider: "openai" | "deterministic_mock";
  model: string;
  headline: string;
  variants: string[];
  cta: string;
  complianceFlags: string[];
  estimatedCostInr: number;
}> {
  const started = Date.now();
  const guard = await checkAiBudgetAndStop("ContentGenerationAgent", `content:${opts.format}`, 0.25, opts.actorId);
  if (!guard.allowed) {
    throw new Error(guard.reason ?? "Blocked by budget/emergency stop");
  }

  const client = getOpenAiClient();
  const fallback = generateDeterministicMarketingVariants(opts);

  if (!client) {
    await recordAiUsage({
      agentName: "ContentGenerationAgent",
      taskType: `content:${opts.format}:${opts.language}`,
      provider: "deterministic_mock",
      model: "fitnex-template-v1",
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostInr: 0,
      durationMs: Date.now() - started,
      actorId: opts.actorId,
    });
    return {
      provider: "deterministic_mock",
      model: "fitnex-template-v1",
      ...fallback,
      estimatedCostInr: 0,
    };
  }

  // Cost-optimized model: always route routine marketing copy to gpt-4o-mini
  const langLabel = opts.language === "hi" ? "Hindi (Devanagari)" : opts.language === "hinglish" ? "Hinglish" : "Indian English";
  const prompt = `Format: ${opts.format}
Language: ${langLabel}
Brand voice: ${guard.config.brandVoice}
Facility: ${opts.gymName} (${opts.city})
Goal: ${opts.goal}
Audience: ${opts.targetAudience}
Tone: ${opts.tone}
Offer: ${opts.offer || "None"}
Creative direction: ${opts.creativeDirection || "Clean, motivating fitness marketplace"}
Return strict JSON: {"headline":"...","cta":"...","variants":["v1","v2","v3"]}`;

  try {
    const completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 600,
      messages: [
        {
          role: "system",
          content: "You are a concise Indian fitness growth copywriter. Never promise guaranteed weight loss or unapproved free credits.",
        },
        { role: "user", content: prompt },
      ],
    });
    const raw = completion.choices[0]?.message?.content ?? "";
    const parsedJson = JSON.parse(raw.replace(/```json|```/g, "").trim()) as {
      headline?: string;
      cta?: string;
      variants?: string[];
    };
    const promptTokens = completion.usage?.prompt_tokens ?? 250;
    const completionTokens = completion.usage?.completion_tokens ?? 220;
    // Approximate gpt-4o-mini cost in INR (~₹0.013 per 1k input + ₹0.05 per 1k output)
    const costInr = Number(((promptTokens * 0.013 + completionTokens * 0.05) / 1000).toFixed(4));

    await recordAiUsage({
      agentName: "ContentGenerationAgent",
      taskType: `content:${opts.format}:${opts.language}`,
      provider: "openai",
      model: "gpt-4o-mini",
      promptTokens,
      completionTokens,
      estimatedCostInr: costInr,
      durationMs: Date.now() - started,
      actorId: opts.actorId,
    });

    return {
      provider: "openai",
      model: "gpt-4o-mini",
      headline: parsedJson.headline || fallback.headline,
      variants: Array.isArray(parsedJson.variants) && parsedJson.variants.length > 0 ? parsedJson.variants.slice(0, 3) : fallback.variants,
      cta: parsedJson.cta || fallback.cta,
      complianceFlags: fallback.complianceFlags,
      estimatedCostInr: costInr,
    };
  } catch {
    await recordAiUsage({
      agentName: "ContentGenerationAgent",
      taskType: `content:${opts.format}:${opts.language}:fallback`,
      provider: "deterministic_mock",
      model: "fitnex-template-v1",
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostInr: 0,
      durationMs: Date.now() - started,
      actorId: opts.actorId,
    });
    return {
      provider: "deterministic_mock",
      model: "fitnex-template-v1",
      ...fallback,
      estimatedCostInr: 0,
    };
  }
}

export function classifySupportTicketHeuristic(input: {
  subject: string;
  description: string;
  categoryCode: string;
  audience: "CUSTOMER" | "PARTNER";
}): {
  suggestedCategory: string;
  suggestedPriority: TicketPriority;
  sentiment: "CALM" | "FRUSTRATED" | "URGENT" | "SAFETY_RISK";
  urgencyScore: number;
  kbMatches: typeof KNOWLEDGE_BASE_ENTRIES;
  draftReply: string;
} {
  const combined = `${input.subject} ${input.description}`.toLowerCase();

  let suggestedCategory = input.categoryCode;
  let suggestedPriority: TicketPriority = "NORMAL";
  let sentiment: "CALM" | "FRUSTRATED" | "URGENT" | "SAFETY_RISK" = "CALM";
  let urgencyScore = 0.35;

  if (/(harass|unsafe|injury|assault|emergency|fire|theft|fraud|scam)/i.test(combined)) {
    suggestedCategory = input.audience === "CUSTOMER" ? "SAFETY_COMPLAINT" : "PARTNER_CUSTOMER_DISPUTE";
    suggestedPriority = "URGENT";
    sentiment = "SAFETY_RISK";
    urgencyScore = 0.96;
  } else if (/(double charged|deducted twice|payment failed|upi|razorpay|payout stuck|settlement)/i.test(combined)) {
    suggestedCategory = input.audience === "CUSTOMER" ? "PAYMENT" : "PARTNER_PAYOUT";
    suggestedPriority = "URGENT";
    sentiment = "URGENT";
    urgencyScore = 0.88;
  } else if (/(refund|cancel|credits missing|wallet)/i.test(combined)) {
    suggestedCategory = input.audience === "CUSTOMER" ? "REFUND" : "PARTNER_SETTLEMENT";
    suggestedPriority = "HIGH";
    sentiment = /angry|worst|cheat|useless|immediately/.test(combined) ? "FRUSTRATED" : "URGENT";
    urgencyScore = 0.74;
  } else if (/(qr|totp|check-in|scan|expired|otp|login|device)/i.test(combined)) {
    suggestedCategory = /otp|login|device/.test(combined) ? "LOGIN_OTP" : "QR_CHECKIN";
    suggestedPriority = "HIGH";
    sentiment = "FRUSTRATED";
    urgencyScore = 0.7;
  }

  const kbMatches = KNOWLEDGE_BASE_ENTRIES.filter((kb) =>
    kb.categoryCodes.includes(suggestedCategory) || kb.categoryCodes.includes(input.categoryCode),
  );

  const kbHint = kbMatches[0]?.answer ?? "Our operations specialist is reviewing your linked Fitnex record.";
  const draftReply = `Hello! Thank you for reaching out to Fitnex Support regarding "${input.subject}". ${kbHint} We have reviewed your request under Human Agent oversight — please reply here if you have any screenshots or transaction references to add.`;

  return {
    suggestedCategory,
    suggestedPriority,
    sentiment,
    urgencyScore,
    kbMatches,
    draftReply,
  };
}
