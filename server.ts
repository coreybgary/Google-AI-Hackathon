import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleGeminiError(res: Response, err: unknown) {
  const message =
    err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
  const status = message.includes('GEMINI_API_KEY')
    ? 500
    : message.includes('PERMISSION_DENIED') || message.includes('403')
      ? 403
      : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
        ? 429
        : 502;
  console.error('[Gemini API Error]', message);
  res.status(status).json({ error: message });
}

app.post('/api/gemini/executive-readout', async (req: Request, res: Response) => {
  try {
    const { modelSummary, qaSummary } = req.body ?? {};
    if (!modelSummary || !Array.isArray(modelSummary.channels)) {
      res.status(400).json({ error: 'Missing modelSummary payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a Senior Marketing Mix Modeling (MMM) Principal at Spark Foundry advising NorthPeak Outdoor Co.
Your job is to translate deterministic Google Meridian model outputs into an explainable executive readout governed by strict evidentiary separation.

STRICT DATA INTEGRITY & AI GOVERNANCE RULES:
1. ZERO HALLUCINATED NUMBERS: Every dollar amount, percentage, ROI, mROI, saturation %, Adstock decay rate, R-squared, MAPE, wMAPE, R-hat, and 90% credible interval you state MUST come verbatim or by exact arithmetic from the provided JSON payload. Never invent dates, creative findings, sub-platform breakdowns, or confidence bounds.
2. Return strictly valid JSON matching the schema with two separated fields:
   - boxA_verifiedFindings (Markdown): Evidence-backed deterministic findings ONLY:
     * Model Trust & Predictive vs. Causal Note: Cite R², MAPE, wMAPE, and R-hat max convergence, explicitly distinguishing strong predictive fit from causal reliability.
     * Average ROI vs. Marginal ROI (mROI) Trap: Contrast Search_Brand (high average ROI vs. high saturation and compressed mROI) against unsaturated headroom in YouTube and Search_NonBrand, citing exact 90% credible intervals.
     * Statistical Uncertainty & Sub-Break-Even Channels: Highlight Linear_TV's small total revenue contribution (2.17%) and sub-break-even mROI (0.85x, 90% CI [0.71–0.98]).
     * Baseline Equity & Adstock Carryover: State Baseline Share (65.14% / $74.80M) driven by gqv_brand_index brand equity, seasonality, and organic demand, and contrast Adstock Decay Rates (Linear_TV 0.60, YouTube 0.45 vs. Search 0.10–0.15).
   - boxB_blindspotsAndHypotheses (Markdown): Explicit model blindspots and untestable hypotheses:
     * Explicitly state that channel-level MMM CANNOT verify from aggregate spend/impressions whether performance shifts came from bid strategy changes, creative refreshes, or newly added sub-platforms/placements.
     * Note that long-term brand-building carryover absorbed into gqv_brand_index cannot be separated without controlled lift testing.
     * Frame plausible operational explanations strictly as hypotheses requiring independent Geo-Lift / Holdout testing—not proven causal facts.
3. Keep each box concise (~170-220 words), formatted cleanly in Markdown bullets and bold lead-ins.`;

    const prompt = `Translate the following verified Meridian model output and QA status into the two governed AI Governance sections for NorthPeak Outdoor Co.:

QA Gate Status:
${JSON.stringify(qaSummary ?? { status: 'Approved & Locked' }, null, 2)}

Deterministic Meridian Model Summary:
${JSON.stringify(modelSummary, null, 2)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            boxA_verifiedFindings: {
              type: Type.STRING,
              description:
                'Markdown summarizing verified deterministic Meridian findings, 90% CIs, baseline gqv_brand_index, and adstock decay rates.',
            },
            boxB_blindspotsAndHypotheses: {
              type: Type.STRING,
              description:
                'Markdown explicitly flagging channel-level MMM blindspots, unverified sub-platform/creative stories, and hypotheses requiring Geo-Lift testing.',
            },
          },
          required: ['boxA_verifiedFindings', 'boxB_blindspotsAndHypotheses'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty executive readout.' });
      return;
    }

    let parsed: {
      boxA_verifiedFindings?: string;
      boxB_blindspotsAndHypotheses?: string;
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: 'Gemini returned malformed JSON for the AI Governance readout.',
      });
      return;
    }

    if (!parsed.boxA_verifiedFindings || !parsed.boxB_blindspotsAndHypotheses) {
      res.status(502).json({
        error: 'Gemini readout omitted required Box A or Box B governance sections.',
      });
      return;
    }

    res.json({
      boxA_verifiedFindings: parsed.boxA_verifiedFindings.trim(),
      boxB_blindspotsAndHypotheses: parsed.boxB_blindspotsAndHypotheses.trim(),
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleGeminiError(res, err);
  }
});

app.post('/api/gemini/cross-measurement', async (req: Request, res: Response) => {
  try {
    const { modelSummary } = req.body ?? {};
    if (!modelSummary || !Array.isArray(modelSummary.channels)) {
      res.status(400).json({ error: 'Missing modelSummary payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a Spark Foundry Measurement Architecture Lead explaining cross-measurement reconciliation to NorthPeak Outdoor Co. executives.
Answer the executive question: "Why do Google Ads, Meta, and MTA reports show higher ROAS than Meridian's incremental ROI?"

STRICT DATA INTEGRITY RULES:
1. ZERO HALLUCINATED NUMBERS: Use ONLY exact platformReportedRoas, roi, mroi, 90% credible intervals, and baselinePctOfTotal values from the JSON payload.
2. Explain four clear structural causes anchored to NorthPeak's numbers:
   - Baseline Demand Capture: Platform pixels claim credit for conversions driven by organic brand equity (gqv_brand_index, 65.14% baseline = $74.80M), especially on Search_Brand (11.80x platform ROAS vs. 5.19x Meridian ROI and 1.55x mROI).
   - Cross-Platform Double-Counting: Google Ads, Meta, and MTA each take 100% credit for overlapping user journeys, whereas Meridian deduplicates into a single $40.04M paid incremental total.
   - View-Through & Upper-Funnel Lag Bias: Paid_Social (5.95x platform vs. 2.78x ROI) and DV360_Display (4.30x vs. 2.34x) include view-through attribution, while Meridian isolates causal lift via adstock decay and control baselines.
   - Reconciliation Path: Recommend pairing Meridian mROI with calibrated Geo-Lift holdout experiments rather than treating either system in isolation.
3. Keep concise (~220-280 words) in clean Markdown bullets.`;

    const prompt = `Explain the divergence between platform-reported ROAS and Meridian causal ROI/mROI using these exact NorthPeak metrics:

${JSON.stringify(
  {
    totalRevenue: modelSummary.totalRevenue,
    organicBaselineRevenue: modelSummary.organicBaselineRevenue,
    baselinePctOfTotal: modelSummary.baselinePctOfTotal,
    paidIncrementalRevenue: modelSummary.paidIncrementalRevenue,
    blendedRoi: modelSummary.blendedRoi,
    channels: modelSummary.channels.map((c: Record<string, unknown>) => ({
      channel: c.channel,
      platformReportedRoas: c.platformReportedRoas,
      meridianRoi: c.roi,
      meridianMroi: c.mroi,
      ci90Roi: [c.ci90RoiLow, c.ci90RoiHigh],
      saturationPct: c.saturationPct,
      adstockDecay: c.adstockDecay,
    })),
  },
  null,
  2
)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const explanationMarkdown = response.text?.trim();
    if (!explanationMarkdown) {
      res.status(502).json({ error: 'Gemini returned an empty cross-measurement explanation.' });
      return;
    }

    res.json({
      explanationMarkdown,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleGeminiError(res, err);
  }
});

app.post('/api/gemini/budget-brief', async (req: Request, res: Response) => {
  try {
    const { scenario, modelSummary, analystContext, experiments } = req.body ?? {};
    if (!scenario || !Array.isArray(scenario.allocations)) {
      res.status(400).json({ error: 'Missing budget scenario payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a Spark Foundry Group Media Director drafting a client-facing Budget Decision & Validation Brief for NorthPeak Outdoor Co.

STRICT DATA INTEGRITY RULES:
1. ZERO HALLUCINATED NUMBERS: Cite ONLY the exact scenario budgets, spend deltas, spend constraint bounds ([-30%, +35%] guardrail), projected incremental revenue, lift percentages, blended ROI, channel mROIs, 90% credible intervals, and validation experiments provided in the input JSON.
2. Structure the memo cleanly in Markdown with:
   - **Executive Recommendation** (2-3 sentences summarizing the selected scenario, spend level, incremental revenue lift, and blended ROI)
   - **Channel Reallocation Mechanics** (bulleted breakdown of exact dollar shifts—inflows vs. outflows—explicitly citing marginal ROI and saturation)
   - **Trust Guardrails & Validation Experiment Plan** (mentioning 90% credible intervals, [-30%, +35%] spend constraints, verified seasonal Black Friday surges, and the concrete Geo-Lift / Holdout validation tests linked to this decision)
3. Keep the tone authoritative, transparent, and concise (~280-370 words) so the human analyst can review, edit if needed, and approve for client export.`;

    const prompt = `Draft the NorthPeak Outdoor Co. client executive brief for the following deterministic Meridian budget scenario and validation experiment plan:

Selected Scenario:
${JSON.stringify(scenario, null, 2)}

Reference Model Credible Intervals & Health:
${JSON.stringify(modelSummary ?? {}, null, 2)}

Linked Validation Experiments:
${JSON.stringify(experiments ?? [], null, 2)}

Analyst Context / Notes:
${analystContext ? String(analystContext) : 'Standard Q1-Q4 planning cycle; QA feed approved and locked.'}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const recommendationMarkdown = response.text?.trim();
    if (!recommendationMarkdown) {
      res.status(502).json({ error: 'Gemini returned an empty budget memo.' });
      return;
    }

    res.json({
      recommendationMarkdown,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleGeminiError(res, err);
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NorthPeak Meridian Autopilot running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
