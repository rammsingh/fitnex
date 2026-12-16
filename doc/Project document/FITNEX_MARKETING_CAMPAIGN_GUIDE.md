# FitNex — Marketing Campaign Guide (AI Command Centre)

**UI Location:** `/growth` (**AI Marketing Command Centre**, Admin-only)

---

## 1. End-to-End Campaign Workflow

1. **Review Recommendations (`/growth` -> AI Manager Tab):**
   - Click **Run AI Strategy Scan** to evaluate real database signals (registered non-bookers, inactive users, newly approved facilities, underutilized slots).
   - Every recommendation explains business reason, target segment, expected action, estimated AI cost, confidence, and execution steps — **never guaranteed revenue**.
2. **Define / Select Dynamic Audience (`/growth` -> Segments Tab):**
   - All segments automatically enforce `users.marketingOptIn = true` (DPDP consent rule). Unsubscribed or opted-out accounts are never included.
3. **Generate Multi-Language Creatives (`/growth` -> AI Content Studio Tab):**
   - Pick any of the **15 supported formats** (Instagram Post/Story, Reels Script, YouTube Shorts, Facebook Campaign, WhatsApp Message, Email Campaign, Google Ads Copy, Meta Ads Copy, Customer Flyer, Partner Flyer, Promo Banner, Festival, Gym Launch, Referral).
   - Select **English (`en`)**, **Hindi (`hi`)**, or **Hinglish (`hinglish`)**, set location/offer/brand voice, and generate **editable variants**.
4. **Create Campaign & Submit to Approval Gate (`/growth` -> Campaigns & Approvals):**
   - Attach segment, channel (`IN_APP`, `EMAIL`, `WHATSAPP`, `META`, `GOOGLE_ADS`), UTM tag, and estimated budget.
   - Duplicate active/draft campaign names + channels are automatically prevented.
   - Every campaign enters **Pending Human Approval**.
5. **Approve & Publish Safely (`/growth` -> Approval Centre):**
   - Approved `IN_APP` notifications dispatch immediately via `notifications`.
   - External channels (`WHATSAPP`, `META`, `GOOGLE_ADS`, unconfigured `EMAIL`) **never fake success**: if official credentials are missing, publishing honestly returns **`BLOCKED_MISSING_INTEGRATION`** with exact copy-ready creative text for manual publishing.
6. **Track Attribution (`/growth` -> Analytics Tab):**
   - Monitor measured `campaign_events` (`impression`, `click`, `qr_scan`, `registration`, `first_booking`, `repeat_booking`) distinctly from AI estimates.
