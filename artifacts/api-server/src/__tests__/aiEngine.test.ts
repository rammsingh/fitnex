import { describe, expect, it } from "vitest";
import { AGENT_NAMES, generateDeterministicMarketingVariants } from "../services/aiEngine";

describe("aiEngine multi-agent content & compliance", () => {
  it("registers all 10 marketing agents plus support intelligence agent", () => {
    expect(AGENT_NAMES).toHaveLength(11);
    expect(AGENT_NAMES).toContain("MarketingStrategyAgent");
    expect(AGENT_NAMES).toContain("SupportIntelligenceAgent");
  });

  it("generates 3 variants across English, Hindi, and Hinglish without exceeding constraints", () => {
    const en = generateDeterministicMarketingVariants({
      format: "instagram_post",
      language: "en",
      gymName: "Iron Forge MG Road",
      city: "Bengaluru",
      goal: "Fill afternoon slots",
      offer: "20% off",
      targetAudience: "College students",
      tone: "energetic",
    });
    expect(en.variants).toHaveLength(3);
    expect(en.headline).toContain("Bengaluru");

    const hi = generateDeterministicMarketingVariants({
      format: "whatsapp",
      language: "hi",
      gymName: "Surya Yoga",
      city: "Noida",
      goal: "New gym launch",
      targetAudience: "Morning yoga lovers",
      tone: "friendly",
    });
    expect(hi.variants).toHaveLength(3);
    expect(hi.variants[0]).toContain("हिन्दी");

    const hinglish = generateDeterministicMarketingVariants({
      format: "reels_script",
      language: "hinglish",
      gymName: "Beast Gym",
      city: "Delhi",
      goal: "Win back inactive users",
      targetAudience: "Gym regulars",
      tone: "urgent",
    });
    expect(hinglish.variants).toHaveLength(3);
    expect(hinglish.variants[0]).toContain("Hinglish");
  });

  it("flags compliance issues for unverified weight-loss or unlimited free credits claims", () => {
    const flagged = generateDeterministicMarketingVariants({
      format: "meta_ad",
      language: "en",
      gymName: "Fit Hub",
      city: "Mumbai",
      goal: "Guaranteed weight loss in 7 days with free unlimited credits",
      targetAudience: "General",
      tone: "urgent",
    });
    expect(flagged.complianceFlags.length).toBeGreaterThan(0);
  });
});
