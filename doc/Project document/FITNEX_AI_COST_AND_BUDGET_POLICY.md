# FitNex — AI Cost & Budget Control Policy

---

## 1. Cost Architecture (`aiEngine.ts` + `ai_marketing_configs`)

| Control | Implementation | Purpose |
| :--- | :--- | :--- |
| **Default Cost-Efficient Model** | `gpt-4o-mini` (configured in `aiEngine.ts`) | Keeps per-task copy generation/triage cost minimal (~₹0.15–₹0.60 per call depending on prompt length) instead of routing routine tasks to expensive flagship models |
| **Zero-Cost Deterministic Fallback** | Automatic fallback when `OPENAI_API_KEY` is unset | Runs full multi-language (`en`/`hi`/`hinglish`) templates and heuristic support triage at **`₹0` cost** for development, QA, and zero-spend operation |
| **Monthly Budget Hard Stop** | `monthlyAiBudgetInr` vs cumulative `ai_usage_logs.costInr` | Rejects external LLM calls once cumulative monthly spend reaches the Admin-configured INR cap (`checkAiBudgetAndStop`) |
| **Emergency Stop Toggle** | `emergencyStop` flag in `ai_marketing_configs` | One-click Admin kill switch that immediately blocks new campaign runs, AI generation, and external publishing |
| **Human Approval Gate** | `humanApprovalRequired: true` (default) | Prevents autonomous external ad launches, bulk messaging, credit grants, or partner pricing changes |
| **Event-Driven Execution** | Triggered on user action / Admin scan rather than 10 always-on background loops | Eliminates idle polling token waste |

---

## 2. Admin Governance Best Practices

- Review **Budget & AI Controls** tab (`/growth`) weekly to track measured spend (`ai_usage_logs`) by agent and provider.
- Do not raise `monthlyAiBudgetInr` above approved monthly experiment limits without Owner sign-off.
- Activate **Emergency Stop** immediately during billing anomalies or suspected abusive trigger loops.
