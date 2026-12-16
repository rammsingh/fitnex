import { Router, type IRouter } from "express";
import OpenAI from "openai";
import { requireRole } from "../middlewares/session";
import { checkAiBudgetAndStop } from "../services/aiEngine";

const router: IRouter = Router();

function getOpenAIClient(): OpenAI | null {
  const apiKey =
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
    apiKey,
  });
}

const CHANNELS: Record<string, string> = {
  whatsapp: "WhatsApp message (max 250 chars, casual, emoji-friendly)",
  instagram: "Instagram caption with relevant hashtags (max 300 chars)",
  sms: "SMS text (max 160 chars, no links, concise)",
  email_subject: "email subject line (max 60 chars, curiosity-driven)",
  google_ad: "Google Ads headline + description (headline max 30 chars, description max 90 chars)",
  offer_banner: "promotional banner headline + subline (punchy, max 15 words headline)",
};

const TONES: Record<string, string> = {
  energetic: "high-energy, motivational, action-oriented",
  friendly:  "warm, approachable, community-focused",
  urgent:    "scarcity-driven, FOMO, time-limited",
  premium:   "aspirational, exclusive, quality-focused",
  humorous:  "light-hearted, fun, witty",
};

/**
 * POST /api/ai/marketing-content
 * Body: { gymName, city, goal, channel, tone, offer?, targetAudience? }
 * Streams SSE: data: { content: "..." }  then  data: { done: true }
 */
router.post("/ai/marketing-content", requireRole(["ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const guard = await checkAiBudgetAndStop("ContentGenerationAgent", "sse_marketing_content", 1, req.user!.id);
  if (!guard.allowed) {
    res.status(402).json({ error: guard.reason ?? "AI execution blocked by budget or Emergency Stop" });
    return;
  }
  const {
    gymName       = "our gym",
    city          = "your city",
    goal          = "attract new members",
    channel       = "whatsapp",
    tone          = "energetic",
    offer         = "",
    targetAudience = "fitness enthusiasts",
  } = req.body as {
    gymName?: string; city?: string; goal?: string;
    channel?: string; tone?: string; offer?: string; targetAudience?: string;
  };

  const channelDesc = CHANNELS[channel] ?? CHANNELS.whatsapp;
  const toneDesc    = TONES[tone]       ?? TONES.energetic;

  const systemPrompt = `You are an expert fitness marketing copywriter for Indian gyms and wellness studios.
You write high-converting, culturally relevant marketing content for Fitnex's gym partners.
Always write in simple Indian English. Use ₹ for prices. Keep content crisp and actionable.`;

  const userPrompt = `Write a ${channelDesc} for:
- Gym/Studio: ${gymName}
- City: ${city}
- Goal: ${goal}
- Target audience: ${targetAudience}
- Tone: ${toneDesc}
${offer ? `- Special offer: ${offer}` : ""}

Generate exactly 3 variations, numbered 1, 2, 3.
Separate each with a blank line.
No preamble — start directly with Variation 1.`;

  const openai = getOpenAIClient();
  if (!openai) {
    res.status(503).json({ error: "AI content generation is not configured (missing OpenAI API key)" });
    return;
  }

  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 1024,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user",   content: userPrompt   },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "ai/marketing-content error");
    if (!res.headersSent) {
      res.status(500).json({ error: "AI generation failed" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI generation failed" })}\n\n`);
      res.end();
    }
  }
});

/**
 * POST /api/ai/gym-description
 * Generates an SEO-friendly facility description
 * Body: { gymName, city, amenities[], type }
 */
router.post("/ai/gym-description", requireRole(["PARTNER", "ADMIN", "MARKETING"]), async (req, res): Promise<void> => {
  const guard = await checkAiBudgetAndStop("ContentGenerationAgent", "sse_gym_description", 1, req.user!.id);
  if (!guard.allowed) {
    res.status(402).json({ error: guard.reason ?? "AI execution blocked by budget or Emergency Stop" });
    return;
  }
  const {
    gymName  = "our gym",
    city     = "your city",
    amenities = [] as string[],
    type     = "gym",
  } = req.body as { gymName?: string; city?: string; amenities?: string[]; type?: string };

  const amenityList = amenities.length > 0 ? amenities.join(", ") : "modern equipment, trained staff";

  const prompt = `Write a compelling 3-sentence description for a fitness facility listing:
- Name: ${gymName}
- City: ${city}
- Type: ${type}
- Key amenities: ${amenityList}

Write it in second person ("You'll find…"). Keep it under 80 words. No bullet points.`;

  const openai = getOpenAIClient();
  if (!openai) {
    res.status(503).json({ error: "AI content generation is not configured (missing OpenAI API key)" });
    return;
  }

  try {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 256,
      messages: [{ role: "user", content: prompt }],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "ai/gym-description error");
    if (!res.headersSent) res.status(500).json({ error: "AI generation failed" });
    else { res.write(`data: ${JSON.stringify({ error: "AI generation failed" })}\n\n`); res.end(); }
  }
});

export default router;
