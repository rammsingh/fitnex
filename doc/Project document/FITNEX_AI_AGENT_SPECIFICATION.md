# FitNex AI Agent Specification

## Agent Registry (`artifacts/api-server/src/services/aiEngine.ts`)
To optimize inference costs, agents execute **on-demand / event-driven** rather than polling continuously, routing routine copy generation to `gpt-4o-mini` (or zero-cost deterministic Indian fitness templates when OpenAI is unconfigured).

| # | Agent | Responsibility | Autonomy Level |
|---|---|---|---|
| 1 | `MarketingStrategyAgent` | Synthesizes registration, retention, occupancy & lead bottlenecks into prioritized recommendations | Advisory (requires Admin review) |
| 2 | `ContentGenerationAgent` | Produces 3 editable variants across 15 formats & 3 languages (`en`, `hi`, `hinglish`) | Draft only |
| 3 | `TrendResearchAgent` | Surfaces new facility launches and category demand imbalances (`GYM` vs `YOGA` vs `CLUB`) | Advisory |
| 4 | `CustomerSegmentationAgent` | Evaluates dynamic segments strictly filtered by `marketing_opt_in = true` | Read/Filter only |
| 5 | `CustomerRetentionAgent` | Identifies 20+ day inactive & never-booked members for win-back drafts | Draft / In-app queued for approval |
| 6 | `PartnerAcquisitionAgent` | Scores `DISCOVERED` leads and generates zero-upfront Bharat Credit sales pitches | Advisory pitch draft |
| 7 | `OfferRecommendationAgent` | Flags `< 40%` occupied upcoming slots for partner-approved promotion suggestions | Suggestion only (never changes prices) |
| 8 | `CampaignAnalyticsAgent` | Aggregates measured UTM funnel metrics & separates actuals from estimates | Read-only reporting |
| 9 | `CampaignOptimizationAgent` | Flags published campaigns with clicks/impressions but low conversion | Advisory |
| 10 | `MarketingComplianceAgent` | Flags unverified medical weight-loss / unlimited-credit claims & enforces opt-out / budget caps | Gatekeeper / Guard |
| 11 | `SupportIntelligenceAgent` | Classifies support tickets, scores urgency/sentiment, detects duplicates, retrieves KB hints & drafts replies | Advisory only (never issues refunds/payouts) |
