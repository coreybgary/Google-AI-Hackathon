# NorthPeak Meridian Autopilot

**NorthPeak Meridian Autopilot** is an always-on, model-agnostic, human-approved Marketing Mix Modeling (MMM) Trust & Intelligence workspace built for **Spark Foundry** media analysts managing **NorthPeak Outdoor Co.**

It follows a strict three-stage governance architecture:
1. **Deterministic JavaScript** executes all multi-partner schema validation, anomaly detection, statistical readiness tests, Hill saturation math, `[-30%, +35%]` budget guardrail checks, and scenario calculations.
2. **Gemini API (`gemini-4-hydrogen`, server-side via `@google/genai`)** interprets verified model outputs under strict **AI Governance evidentiary separation** (Box A Verified Findings vs. Box B Model Blindspots & Hypotheses) and powers the **Cross-Measurement Translator**.
3. **Human Analyst Approval** gates progression from raw multi-partner QA to model readouts, tracks Geo-Lift validation experiments, and signs off on final client exports (`Approve & Export Client Decision Brief` in Markdown & PDF).

---

## Key Capabilities & Workflow

### Persistent 5-Dimension MMM Trust Scorecard
Replaces misleading single blended reliability scores with five independent, evidence-based tiers (`Validated`, `Validated (with Uncertainty Flags)`, `Directional`, `At Risk`, `Not Assessable`):
1. **Data Trust:** Starts as `At Risk` while multi-partner defects exist in `mmm_weekly_media_feed_raw.csv`; flips to `Validated` once the analyst approves deterministic QA fixes and locks the feed.
2. **Model Trust:** `Validated` — surfaces `R² = 0.914`, `MAPE = 4.6%`, `wMAPE = 4.1%`, and `R̂ max = 1.018` (Converged), explicitly distinguishing predictive fit from causal reliability.
3. **Result Trust:** `Validated (with Uncertainty Flags)` — surfaces 90% credible intervals (`ci_lo–ci_hi`) and flags small or sub-break-even channels such as `Linear_TV` (`2.17%` of total revenue, `0.85x` mROI `[0.71–0.98]`).
4. **Decision Trust:** `Validated` — evaluates reallocations strictly on marginal ROI (`mROI`), Hill saturation curves, and `[-30%, +35%]` spend guardrails.
5. **Measurement Trust:** `Directional` — tracks Geo-Lift holdout experiments and cross-measurement reconciliation required to validate channel-level shifts.

### Stage 1: Multi-Partner Feed Health Checker ("Can I trust the data?")
Audits raw weekly media feeds (`mmm_weekly_media_feed_raw.csv`) tagged by **Source Partner** (`Google_Ads_API`, `DV360_BidManager_Report`, `Meta_Ads_Export`, `Agency_TV_PostLog_CSV`, `DV360_Billing_Adjustment`) against NorthPeak Outdoor Co.'s **104-week × 6-channel canonical schema** (`624` cells):
- **Unit Mismatch Detection:** Flags `USD_MICROS` spend inflation (YouTube Oct 2026) and `IMPRESSIONS_K` scaling drops (DV360_Display Aug 2026).
- **Cross-Partner Naming Drift & Fuzzy Alias Scoring:** Standardizes drifted aliases (`Google_Search_NB`, `YT_Video`, `Meta_Social`, `DV360 - Display`, trailing-space `"youtube "`, `Programmatic_Display`).
- **Rolling 8-Week MAD Spend Anomaly Detection:** Identifies the 10x `Search_NonBrand` decimal error on `2026-04-13` (`$520,997` vs. `~$52k` normal with flat impressions).
- **Missing Periods, Duplicates & Billing Adjustments:** Imputes 3 missing weeks (`DV360_Display` `2026-06-08` & `2026-06-15`, `Paid_Social` `2026-09-14`), deduplicates `Linear_TV` (`2026-08-03`), and removes `DV360_Billing_Adjustment` (`-$4,200` on `2026-07-20`).
- **Smart False-Positive Guard:** Applies a green **Verified Seasonal Peak — Not an Anomaly** badge on Black Friday weeks (`2025-11-24`, `2026-11-23`) where spend, impressions, and conversions scaled proportionally.
- **Playable Dino QA Runner & SHA-256 Provenance:** Includes the Chrome No-Wifi T-Rex runner and emits an immutable SHA-256 provenance manifest upon lock.

### Stage 2: Explainable Model Readout & AI Governance ("What does the model mean?")
- **Model Diagnostics & Baseline Equity:** Displays `R² = 0.914`, `MAPE = 4.6%`, `wMAPE = 4.1%`, `R̂ max = 1.018`, `65.14%` Baseline Share (`$74.80M` driven by `gqv_brand_index`), `$40.04M` Paid Incremental Revenue (`3.34x` Blended ROI), and Meridian **Adstock Decay Rates** (`Linear_TV 0.60`, `YouTube 0.45`, vs. Search `0.10–0.15`).
- **Interactive 90% CI Error Bars & Hill Saturation Curves:** Toggle between `ROI vs. mROI Curves` (with 1.0x 90% mROI whiskers), `90% CI Error Bars` (highlighting `Linear_TV`'s sub-break-even `[0.71–0.98]` range), and `Hill Spend Curves`.
- **Two-Box AI Governance Output:** Gemini separates every readout into **Box A — Verified Model Findings (Evidence-Backed)** and **Box B — Model Blindspots & Hypotheses Requiring Testing** (flagging sub-platform/creative blindspots that channel-level MMM cannot prove without Geo-Lift tests).
- **Cross-Measurement Translator:** Compares platform-reported ROAS (`Search_Brand 11.80x`, `Paid_Social 5.95x`, `YouTube 5.40x`) against Meridian causal ROI/mROI and generates a plain-language executive explanation of why platforms over-report.

### Stage 3: Decision Assistant & Measurement Accountability Tracker ("What should we do?")
- **Four Deterministic Scenarios & Guardrails:** Toggle between `Historical_Baseline` (`$12.0M`), `Fixed_Budget_Optimal` (`$12.0M` → `+$1.52M` / `+3.79%` lift, shifting `-$1.45M` into `+$840k` YouTube and `+$610k` Non-Brand Search inside `[-30%, +35%]` bounds), `Growth_Plus_15pct_Optimal` (`$13.8M` → `+$4.82M` lift), and `Target_mROI_2_0_Flexible` (`$11.74M` → `3.52x` blended ROI).
- **Measurement Accountability & Experiment Tracker:** Tracks scenario-linked Geo-Lift and holdout validation plans (`Proposed` → `Approved` → `Live` → `Validated`) with editable owners, impact notes, and custom experiment creation.
- **Human Sign-Off & Brief Export:** Analysts review/edit Gemini's memo and click **Approve & Export Client Decision Brief** to export Markdown (`.md`) or print-ready PDF briefs embedded with the validation experiment plan and QA SHA-256 provenance manifest.

---

## Architecture & File Tree

```text
├── server.ts                          # Express server + Vite dev middleware + @google/genai governance routes
├── index.html                         # HTML shell & typography (Plus Jakarta Sans, DM Sans, JetBrains Mono)
├── metadata.json                      # App identity & server-side Gemini capability declaration
└── src/
    ├── App.tsx                        # Workspace shell, 5-Dimension scorecard, and workflow state orchestration
    ├── index.css                      # Tailwind v4 tokens & @media print PDF export styling
    ├── types/meridian.ts              # Strict TypeScript interfaces for QA, Trust tiers, curves & experiments
    ├── data/
    │   ├── trackBDefaults.ts          # Built-in 104×6 Track B feeds, metrics, curves, scenarios & experiments
    │   └── glossaryDefinitions.ts     # Structured domain glossary for in-app Definitions modal & tooltips
    ├── engine/
    │   ├── csvParsers.ts              # Deterministic CSV & JSON parsers supporting partner metadata & uploads
    │   ├── hash.ts                    # Synchronous SHA-256 implementation for provenance manifests
    │   └── qaEngine.ts                # Deterministic QA rules, partner tagging, MAD outliers & tie-out
    └── components/
        ├── TrustScorecardHeader.tsx   # Persistent 5-Dimension MMM Trust Scorecard executive header
        ├── ChromeDinoQA.tsx           # Playable Chrome No-Wifi T-Rex QA runner
        ├── InfoTip.tsx                # Accessible inline definition popover tooltip
        ├── GlossaryModal.tsx          # Searchable Metric & QA Definitions modal
        ├── DatasetUploadModal.tsx     # File inspector, CSV/JSON uploader & Track B default reset
        ├── HillSaturationChart.tsx    # Interactive SVG ROI vs. mROI, 90% CI Error Bars & Hill curve explorer
        ├── MarkdownView.tsx           # Safe React Markdown renderer (no raw HTML injection)
        ├── Tab1FeedQAGate.tsx         # Multi-Partner Feed Health Checker, partner filter & lock gate
        ├── Tab2ReadoutExplorer.tsx    # Explainable Readout, Two-Box AI Governance & Cross-Measurement panel
        └── Tab3BudgetSimulator.tsx    # Decision Assistant, Experiment Tracker, human sign-off & brief export
```

---

## Local Setup & Commands

1. Configure `GEMINI_API_KEY` in your environment or secrets panel (see `.env.example`). Never expose API keys in client-side code.
2. Install dependencies and start the full-stack server on port `3000`:
   ```bash
   npm install
   npm run dev
   ```
3. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   npm start
   ```
