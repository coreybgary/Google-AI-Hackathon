export interface GlossaryEntry {
  term: string;
  shortLabel?: string;
  category: 'QA & Data Engineering' | 'Meridian & Econometrics' | 'Budget & Governance';
  formulaOrThreshold?: string;
  definition: string;
}

export const GLOSSARY_DEFINITIONS: GlossaryEntry[] = [
  // QA & Data Engineering
  {
    term: 'Canonical 104×6 Schema',
    category: 'QA & Data Engineering',
    formulaOrThreshold: '104 Mondays × 6 Channels = 624 cells',
    definition:
      'The standardized weekly panel expected by Meridian: consecutive Monday-start weeks from 2025-01-06 through 2026-12-28 across YouTube, Search_Brand, Search_NonBrand, DV360_Display, Paid_Social, and Linear_TV.',
  },
  {
    term: 'USD_MICROS & IMPRESSIONS_K',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Spend ÷ 1,000,000 · Impressions × 1,000',
    definition:
      'Ad-platform export unit mismatches where spend arrives in millionths of a dollar (micros) or impressions arrive in thousands. Left uncorrected, micros inflate spend by 1,000,000x and distort Hill saturation curves.',
  },
  {
    term: 'Rolling 8-Week MAD Z-Score',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'z_MAD ≥ 4.5 & CPM ≥ 2.5× rolling median',
    definition:
      'Median Absolute Deviation (MAD) computed across the 8 weeks surrounding each observation. Unlike standard deviation, MAD resists extreme spikes and isolates true decimal errors (like 10x spend with flat impressions) without clipping seasonal peaks.',
  },
  {
    term: 'Channel Name Drift & Fuzzy Alias',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Similarity ≥ 45% (Levenshtein + Token)',
    definition:
      'Inconsistent platform naming (such as YT_Video, Google_Search_NB, Meta_Social, DV360 - Display, trailing-space "youtube ", or Programmatic_Display) mapped deterministically back to the 6 canonical channels.',
  },
  {
    term: 'Conversion / Pixel Outage Guard',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Normal impressions & Conversions < 15% median',
    definition:
      'Detects tracking breaks where media spend and impressions deliver normally but site conversions suddenly drop to zero or near-zero, preventing broken tagging from depressing modeled ROI.',
  },
  {
    term: 'Incomplete Trailing Week',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Final week spend drop > 40% vs. prior 4w avg',
    definition:
      'Flags partial mid-week data pulls at the tail of an export where spend drops abruptly across all channels simultaneously, avoiding artificial downward bias in adstock tail decay.',
  },
  {
    term: 'Verified Seasonal Surge Guard',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Spend ≥ 1.8× with CPM & CPA within 0.7×–1.4×',
    definition:
      'A smart false-positive filter that verifies proportional lift across spend, impressions, and conversions during Black Friday and major retail events so legitimate peak demand is preserved intact.',
  },
  {
    term: 'SHA-256 Provenance Manifest',
    category: 'QA & Data Engineering',
    formulaOrThreshold: 'Cryptographic Raw + Clean CSV Fingerprints',
    definition:
      'An immutable audit JSON pairing the SHA-256 hash of the uploaded raw CSV, the locked clean CSV hash, active repair rule IDs, and the analyst lock timestamp.',
  },

  // Meridian & Econometrics
  {
    term: 'Out-of-Sample R²',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Target ≥ 0.85 (Track B: 0.914)',
    definition:
      'Proportion of revenue variance explained by the Meridian Bayesian model on held-out time periods. An R² of 0.914 indicates 91.4% of revenue movement is accurately captured.',
  },
  {
    term: 'Holdout MAPE',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Target < 8.0% (Track B: 4.6%)',
    definition:
      'Mean Absolute Percentage Error between model-predicted and actual weekly revenue on out-of-sample weeks, measuring forecasting accuracy in percentage terms.',
  },
  {
    term: 'wMAPE (Weighted MAPE)',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Σ|y - ŷ| / Σ|y| (Track B: 4.1%)',
    definition:
      'Volume-weighted Mean Absolute Percentage Error across holdout periods. Weighting errors by weekly revenue ensures high-volume retail weeks (like Black Friday) carry appropriate weight.',
  },
  {
    term: 'gqv_brand_index & Baseline Carryover',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: '65.14% Baseline ($74.80M)',
    definition:
      'Google Query Volume (GQV) brand search interest covariate controlling for organic brand equity, seasonality, and base demand. Long-term brand-building carryover can be absorbed into this baseline.',
  },
  {
    term: 'Adstock Decay Rate',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Linear_TV 0.60 · YouTube 0.45 · Search 0.10–0.15',
    definition:
      'Geometric carryover coefficient (0 to 1) capturing how long media impressions continue driving conversions in subsequent weeks. Upper-funnel video decays slower than direct-response search.',
  },
  {
    term: 'Gelman-Rubin R̂ max',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Converged < 1.05 (Track B: 1.018)',
    definition:
      'MCMC Bayesian convergence diagnostic comparing variance between and within Markov chains. Values below 1.05 confirm the posterior distribution has stabilized.',
  },
  {
    term: '90% Credible Interval (CI)',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: '5th to 95th Posterior Percentile',
    definition:
      'Bayesian uncertainty range containing 90% of posterior probability mass for a channel’s incremental revenue, ROI, or mROI. Narrower intervals indicate stronger statistical certainty.',
  },
  {
    term: 'Hill Saturation Curve',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'R(x) = β · x^S / (x^S + K^S)',
    definition:
      'Concave S-curve modeling diminishing marginal returns as spend increases. Parameterized by maximum revenue ceiling (β), half-saturation spend (K), and curve steepness (S).',
  },
  {
    term: 'ROI vs. Marginal ROI (mROI)',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'ROI = Rev / Spend · mROI = dRev / dSpend',
    definition:
      'Average ROI measures total return across all dollars spent so far, while Marginal ROI (mROI) measures the incremental revenue generated by the very next dollar. Budget optimizers allocate based on mROI, not average ROI.',
  },
  {
    term: 'The Brand Search Trap',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Search_Brand: 5.19x ROI · 81.9% Sat · 1.55x mROI',
    definition:
      'Over-investing in Brand Search because its historical average ROI looks highest (5.19x), overlooking that the curve is 81.9% saturated and each extra dollar returns only 1.55x—half of YouTube’s 3.02x mROI.',
  },
  {
    term: 'Multicollinearity (Pearson |r|)',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'Flagged when pairwise |r| > 0.85',
    definition:
      'Measures how closely two channels’ weekly spend series move together. Very high correlation makes it harder for MMM to separate each channel’s independent contribution, widening 90% CIs.',
  },
  {
    term: 'Spend Coefficient of Variation (CV)',
    category: 'Meridian & Econometrics',
    formulaOrThreshold: 'CV = σ / μ ≥ 0.08 across ≥ 26 active weeks',
    definition:
      'Ratio of weekly spend standard deviation to mean spend. Adequate flighting variation is required for Meridian to identify diminishing-returns curvature.',
  },

  // Budget & Governance
  {
    term: 'Finance Ledger Tie-Out',
    category: 'Budget & Governance',
    formulaOrThreshold: 'Tolerance ±0.50% vs. Reference Clean Ledger',
    definition:
      'Deterministic reconciliation checking that repaired spend totals per channel match approved finance/media billing records within half a percent before modeling.',
  },
  {
    term: 'Fixed Budget Optimal',
    category: 'Budget & Governance',
    formulaOrThreshold: '$12.0M Spend → +$1.52M (+3.79%) Lift',
    definition:
      'Zero-net-budget reallocation holding total spend constant at $12.0M while shifting $1.45M from saturated Linear TV, Display, Brand Search, and Social into YouTube (+$840k) and Non-Brand Search (+$610k).',
  },
  {
    term: 'Growth +15% Optimal',
    category: 'Budget & Governance',
    formulaOrThreshold: '$13.8M Spend → +$4.82M (+12.04%) Lift',
    definition:
      'Expansion scenario deploying +$1.80M in incremental budget primarily into unsaturated YouTube and Non-Brand Search curves.',
  },
  {
    term: 'Target mROI ≥ 2.0x Flexible',
    category: 'Budget & Governance',
    formulaOrThreshold: '$11.74M Spend → 3.52x Blended ROI',
    definition:
      'Efficiency-constrained optimization trimming spend on lower-yielding channels until every channel operates at or near a 2.0x marginal return floor.',
  },
  {
    term: 'Human-in-the-Loop Sign-Off',
    category: 'Budget & Governance',
    formulaOrThreshold: 'Hard QA Gate + Named Export Sign-Off',
    definition:
      'Spark Foundry governance control ensuring deterministic JS computes all math, Gemini only interprets verified payloads, and a human analyst verifies and signs off before client export.',
  },
  {
    term: '5-Dimension MMM Trust Scorecard',
    category: 'Budget & Governance',
    formulaOrThreshold: 'Data · Model · Result · Decision · Measurement',
    definition:
      'Evidence-based grading across five independent dimensions (Validated, Validated with Uncertainty Flags, Directional, At Risk, or Not Assessable)—never collapsed into a misleading single blended score.',
  },
  {
    term: 'Geo-Lift Holdout Test',
    category: 'Budget & Governance',
    formulaOrThreshold: '4-to-6 Week Matched-Market Experiment',
    definition:
      'Controlled regional experiment comparing test vs. control DMAs to independently verify Meridian channel incrementality and upper-funnel budget expansions.',
  },
  {
    term: 'Cross-Measurement Reconciliation',
    category: 'Budget & Governance',
    formulaOrThreshold: 'Platform ROAS vs. Meridian Causal ROI',
    definition:
      'Reconciles inflated ad-platform ROAS (caused by baseline demand capture, view-through credit, and multi-touch double-counting) against Meridian causal incremental ROI.',
  },
];

export function getDefinitionByTerm(term: string): GlossaryEntry | undefined {
  const q = term.toLowerCase();
  return GLOSSARY_DEFINITIONS.find(
    (d) => d.term.toLowerCase() === q || d.term.toLowerCase().includes(q)
  );
}
