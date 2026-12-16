# FitNex AI Cost Control, Marketing Integration & Test Report

## 1. AI Cost & Budget Policy (`FITNEX_AI_COST_AND_BUDGET_POLICY`)
- **Model Routing:** Uses low-cost `gpt-4o-mini` (`~₹0.013/1K input + ₹0.05/1K output tokens`, `max_completion_tokens: 600`) when an OpenAI key is configured; zero-cost deterministic template engine (`₹0`) when unconfigured or offline.
- **Hard Controls (`marketing_config`):**
  - Default `humanApprovalRequired = true` on all campaigns & external sends.
  - Hard monthly AI spend cap (`monthlyAiBudgetInr`, default `₹5,000`) checked **before** LLM execution (`BLOCKED_BUDGET` logged on breach).
  - Hard single-campaign cap (`maxCampaignBudgetInr`, default `₹25,000`).
  - Instant Admin **Emergency Stop** (`emergencyStop = true`) halts all AI generation (`HTTP 402`) and external publishing (`HTTP 403`).

## 2. External Integration Status Matrix

| Channel / Provider | Configured Local Status | Behavior When Unconfigured | Required Owner Env Keys |
|---|---|---|---|
| FitNex In-App Notifications | **READY** | Live PostgreSQL delivery to `marketing_opt_in = true` segment | None |
| OpenAI (`gpt-4o-mini`) | **MOCK FALLBACK** | Zero-cost deterministic multi-language copy templates | `OPENAI_API_KEY` |
| Email (`Nodemailer` SMTP) | **BLOCKED (Preview Log)** | Campaign marks `BLOCKED_MISSING_INTEGRATION`; logs preview safely | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` |
| WhatsApp Business API | **BLOCKED** | Campaign sets `BLOCKED_MISSING_INTEGRATION` + Copy Manual Bundle | `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID` |
| Meta (Instagram & Facebook) | **BLOCKED** | Sets `BLOCKED_MISSING_INTEGRATION` + manual export | `META_ACCESS_TOKEN`, `META_PAGE_ID` |
| Google Ads API | **BLOCKED** | Sets `BLOCKED_MISSING_INTEGRATION` + manual copy | `GOOGLE_ADS_API_KEY` |

## 3. Marketing Guide & Test Verification Summary
- **Workflow:** Run Multi-Agent Scan → Generate Editable Content (`en`/`hi`/`hinglish`) → Select Consent-Filtered Segment → Submit Campaign → Admin Approves in Approval Centre → Publish (In-App live / External honest `BLOCKED` status) → Track UTM events in Analytics.
- **Automated Verification (`aiEngine.test.ts` + `v4_api_e2e_test.mjs` `V4-GROWTH-E2E`):** Verified 3-language variants, compliance claim warnings, duplicate `utm_campaign` `409` rejection, opted-out segment exclusion, human approval `403` enforcement, WhatsApp unconfigured `BLOCKED_MISSING_INTEGRATION`, and Emergency Stop hard block.
