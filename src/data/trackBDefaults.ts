import {
  BudgetScenario,
  CANONICAL_CHANNELS,
  CanonicalChannel,
  MeridianModelSummary,
  TrackBDataset,
  ValidationExperiment,
} from '../types/meridian';

// Generate 104 canonical Monday week_start dates from 2025-01-06 through 2026-12-28
export function getCanonical104Weeks(): string[] {
  const weeks: string[] = [];
  const start = new Date(Date.UTC(2025, 0, 6)); // 2025-01-06 (Monday)
  for (let i = 0; i < 104; i++) {
    const d = new Date(start.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    weeks.push(d.toISOString().slice(0, 10));
  }
  return weeks;
}

export const DEFAULT_MODEL_SUMMARY: MeridianModelSummary = {
  modelVersion: 'Google Meridian v1.1 (Hierarchical Geo-Weekly Bayesian MMM)',
  clientName: 'NorthPeak Outdoor Co.',
  agencyName: 'Spark Foundry',
  modelingWindow: '2025-01-06 to 2026-12-28 (104 weeks)',
  rSquared: 0.914,
  mape: 0.046,
  wMape: 0.041,
  rHatMax: 1.018,
  totalRevenue: 114840000,
  paidIncrementalRevenue: 40040000,
  organicBaselineRevenue: 74800000,
  baselinePctOfTotal: 65.14,
  baselineDriverNote:
    'Driven by gqv_brand_index brand equity, seasonality, and organic demand (which can absorb long-term brand-building carryover).',
  totalMediaSpend: 12000000,
  blendedRoi: 3.34,
  channels: [
    {
      channel: 'YouTube',
      displayName: 'YouTube',
      sourcePartner: 'Google_Ads_API',
      historicalSpend: 2400000,
      incrementalRevenue: 9888000,
      ci90RevLow: 8420000,
      ci90RevHigh: 11380000,
      roi: 4.12,
      ci90RoiLow: 3.51,
      ci90RoiHigh: 4.74,
      mroi: 3.02,
      ci90MroiLow: 2.54,
      ci90MroiHigh: 3.51,
      saturationPct: 47.3,
      contributionSharePct: 24.7,
      totalRevContributionPct: 8.61,
      adstockDecay: 0.45,
      platformReportedRoas: 5.4,
      hillSlopeS: 1.391,
      hillHalfSatK: 2598240,
      hillMaxBeta: 20904863,
    },
    {
      channel: 'Search_NonBrand',
      displayName: 'Search (Non-Brand)',
      sourcePartner: 'Google_Ads_API',
      historicalSpend: 2600000,
      incrementalRevenue: 10010000,
      ci90RevLow: 8640000,
      ci90RevHigh: 11420000,
      roi: 3.85,
      ci90RoiLow: 3.32,
      ci90RoiHigh: 4.39,
      mroi: 2.58,
      ci90MroiLow: 2.16,
      ci90MroiHigh: 3.01,
      saturationPct: 51.4,
      contributionSharePct: 25.0,
      totalRevContributionPct: 8.72,
      adstockDecay: 0.15,
      platformReportedRoas: 6.1,
      hillSlopeS: 1.379,
      hillHalfSatK: 2497260,
      hillMaxBeta: 19474708,
    },
    {
      channel: 'Search_Brand',
      displayName: 'Search (Brand)',
      sourcePartner: 'Google_Ads_API',
      historicalSpend: 1600000,
      incrementalRevenue: 8304000,
      ci90RevLow: 7120000,
      ci90RevHigh: 9490000,
      roi: 5.19,
      ci90RoiLow: 4.45,
      ci90RoiHigh: 5.93,
      mroi: 1.55,
      ci90MroiLow: 1.18,
      ci90MroiHigh: 1.94,
      saturationPct: 81.9,
      contributionSharePct: 20.7,
      totalRevContributionPct: 7.23,
      adstockDecay: 0.1,
      platformReportedRoas: 11.8,
      hillSlopeS: 1.65,
      hillHalfSatK: 640530,
      hillMaxBeta: 10139194,
    },
    {
      channel: 'Paid_Social',
      displayName: 'Paid Social',
      sourcePartner: 'Meta_Ads_Export',
      historicalSpend: 2100000,
      incrementalRevenue: 5838000,
      ci90RevLow: 4790000,
      ci90RevHigh: 6910000,
      roi: 2.78,
      ci90RoiLow: 2.28,
      ci90RoiHigh: 3.29,
      mroi: 1.62,
      ci90MroiLow: 1.24,
      ci90MroiHigh: 2.01,
      saturationPct: 73.4,
      contributionSharePct: 14.6,
      totalRevContributionPct: 5.08,
      adstockDecay: 0.25,
      platformReportedRoas: 5.95,
      hillSlopeS: 2.191,
      hillHalfSatK: 1321950,
      hillMaxBeta: 7953678,
    },
    {
      channel: 'DV360_Display',
      displayName: 'DV360 Display',
      sourcePartner: 'DV360_BidManager_Report',
      historicalSpend: 1500000,
      incrementalRevenue: 3510000,
      ci90RevLow: 2740000,
      ci90RevHigh: 4290000,
      roi: 2.34,
      ci90RoiLow: 1.83,
      ci90RoiHigh: 2.86,
      mroi: 1.22,
      ci90MroiLow: 0.88,
      ci90MroiHigh: 1.59,
      saturationPct: 78.5,
      contributionSharePct: 8.8,
      totalRevContributionPct: 3.06,
      adstockDecay: 0.2,
      platformReportedRoas: 4.3,
      hillSlopeS: 2.425,
      hillHalfSatK: 879335,
      hillMaxBeta: 4471338,
    },
    {
      channel: 'Linear_TV',
      displayName: 'Linear TV',
      sourcePartner: 'Agency_TV_PostLog_CSV',
      historicalSpend: 1800000,
      incrementalRevenue: 2490000,
      ci90RevLow: 1920000,
      ci90RevHigh: 3060000,
      roi: 1.38,
      ci90RoiLow: 1.07,
      ci90RoiHigh: 1.7,
      mroi: 0.85,
      ci90MroiLow: 0.71,
      ci90MroiHigh: 0.98,
      saturationPct: 86.4,
      contributionSharePct: 6.2,
      totalRevContributionPct: 2.17,
      adstockDecay: 0.6,
      platformReportedRoas: 1.9,
      hillSlopeS: 4.518,
      hillHalfSatK: 1194685,
      hillMaxBeta: 2881944,
    },
  ],
};

export const DEFAULT_BUDGET_SCENARIOS: BudgetScenario[] = [
  {
    id: 'Historical_Baseline',
    label: 'Historical Baseline ($12.0M)',
    description:
      'Actual observed 104-week media allocation across NorthPeak Outdoor Co. channels before Meridian reallocation.',
    totalSpend: 12000000,
    spendDeltaVsBaseline: 0,
    projectedIncrementalRevenue: 40040000,
    revenueLiftVsBaseline: 0,
    revenueLiftPct: 0,
    blendedRoi: 3.34,
    targetMroiFloor: null,
    allocations: [
      {
        channel: 'YouTube',
        baselineSpend: 2400000,
        recommendedSpend: 2400000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 9888000,
        projectedRoi: 4.12,
        projectedMroi: 3.02,
        projectedSaturationPct: 47.3,
      },
      {
        channel: 'Search_NonBrand',
        baselineSpend: 2600000,
        recommendedSpend: 2600000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 10010000,
        projectedRoi: 3.85,
        projectedMroi: 2.58,
        projectedSaturationPct: 51.4,
      },
      {
        channel: 'Search_Brand',
        baselineSpend: 1600000,
        recommendedSpend: 1600000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 8304000,
        projectedRoi: 5.19,
        projectedMroi: 1.55,
        projectedSaturationPct: 81.9,
      },
      {
        channel: 'Paid_Social',
        baselineSpend: 2100000,
        recommendedSpend: 2100000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 5838000,
        projectedRoi: 2.78,
        projectedMroi: 1.62,
        projectedSaturationPct: 73.4,
      },
      {
        channel: 'DV360_Display',
        baselineSpend: 1500000,
        recommendedSpend: 1500000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 3510000,
        projectedRoi: 2.34,
        projectedMroi: 1.22,
        projectedSaturationPct: 78.5,
      },
      {
        channel: 'Linear_TV',
        baselineSpend: 1800000,
        recommendedSpend: 1800000,
        spendDelta: 0,
        spendDeltaPct: 0,
        projectedIncrementalRevenue: 2490000,
        projectedRoi: 1.38,
        projectedMroi: 0.85,
        projectedSaturationPct: 86.4,
      },
    ],
  },
  {
    id: 'Fixed_Budget_Optimal',
    label: 'Fixed Budget Optimal ($12.0M)',
    description:
      'Zero-net-budget reallocation shifting $1.45M out of saturated Linear TV, Display, Brand Search, and Social into high-mROI YouTube and Non-Brand Search.',
    totalSpend: 12000000,
    spendDeltaVsBaseline: 0,
    projectedIncrementalRevenue: 41560000,
    revenueLiftVsBaseline: 1520000,
    revenueLiftPct: 3.79,
    blendedRoi: 3.46,
    targetMroiFloor: null,
    allocations: [
      {
        channel: 'YouTube',
        baselineSpend: 2400000,
        recommendedSpend: 3240000,
        spendDelta: 840000,
        spendDeltaPct: 35.0,
        projectedIncrementalRevenue: 12132000,
        projectedRoi: 3.74,
        projectedMroi: 2.34,
        projectedSaturationPct: 58.0,
      },
      {
        channel: 'Search_NonBrand',
        baselineSpend: 2600000,
        recommendedSpend: 3210000,
        spendDelta: 610000,
        spendDeltaPct: 23.5,
        projectedIncrementalRevenue: 11498000,
        projectedRoi: 3.58,
        projectedMroi: 2.18,
        projectedSaturationPct: 62.1,
      },
      {
        channel: 'Search_Brand',
        baselineSpend: 1600000,
        recommendedSpend: 1260000,
        spendDelta: -340000,
        spendDeltaPct: -21.25,
        projectedIncrementalRevenue: 7660000,
        projectedRoi: 6.08,
        projectedMroi: 2.26,
        projectedSaturationPct: 75.3,
      },
      {
        channel: 'Paid_Social',
        baselineSpend: 2100000,
        recommendedSpend: 1790000,
        spendDelta: -310000,
        spendDeltaPct: -14.76,
        projectedIncrementalRevenue: 5280000,
        projectedRoi: 2.95,
        projectedMroi: 2.02,
        projectedSaturationPct: 65.8,
      },
      {
        channel: 'DV360_Display',
        baselineSpend: 1500000,
        recommendedSpend: 1120000,
        spendDelta: -380000,
        spendDeltaPct: -25.33,
        projectedIncrementalRevenue: 2540000,
        projectedRoi: 2.27,
        projectedMroi: 1.78,
        projectedSaturationPct: 62.6,
      },
      {
        channel: 'Linear_TV',
        baselineSpend: 1800000,
        recommendedSpend: 1380000,
        spendDelta: -420000,
        spendDeltaPct: -23.33,
        projectedIncrementalRevenue: 2450000,
        projectedRoi: 1.78,
        projectedMroi: 1.72,
        projectedSaturationPct: 67.4,
      },
    ],
  },
  {
    id: 'Growth_Plus_15pct_Optimal',
    label: 'Growth +15% Optimal ($13.8M)',
    description:
      'Expansion plan deploying +$1.80M incremental budget primarily into unsaturated upper-funnel YouTube and Non-Brand Search demand capture.',
    totalSpend: 13800000,
    spendDeltaVsBaseline: 1800000,
    projectedIncrementalRevenue: 44860000,
    revenueLiftVsBaseline: 4820000,
    revenueLiftPct: 12.04,
    blendedRoi: 3.25,
    targetMroiFloor: null,
    allocations: [
      {
        channel: 'YouTube',
        baselineSpend: 2400000,
        recommendedSpend: 3820000,
        spendDelta: 1420000,
        spendDeltaPct: 59.17,
        projectedIncrementalRevenue: 13380000,
        projectedRoi: 3.5,
        projectedMroi: 2.01,
        projectedSaturationPct: 63.4,
      },
      {
        channel: 'Search_NonBrand',
        baselineSpend: 2600000,
        recommendedSpend: 3680000,
        spendDelta: 1080000,
        spendDeltaPct: 41.54,
        projectedIncrementalRevenue: 12440000,
        projectedRoi: 3.38,
        projectedMroi: 1.88,
        projectedSaturationPct: 66.9,
      },
      {
        channel: 'Search_Brand',
        baselineSpend: 1600000,
        recommendedSpend: 1380000,
        spendDelta: -220000,
        spendDeltaPct: -13.75,
        projectedIncrementalRevenue: 7920000,
        projectedRoi: 5.74,
        projectedMroi: 1.98,
        projectedSaturationPct: 77.9,
      },
      {
        channel: 'Paid_Social',
        baselineSpend: 2100000,
        recommendedSpend: 2150000,
        spendDelta: 50000,
        spendDeltaPct: 2.38,
        projectedIncrementalRevenue: 5915000,
        projectedRoi: 2.75,
        projectedMroi: 1.56,
        projectedSaturationPct: 74.2,
      },
      {
        channel: 'DV360_Display',
        baselineSpend: 1500000,
        recommendedSpend: 1290000,
        spendDelta: -210000,
        spendDeltaPct: -14.0,
        projectedIncrementalRevenue: 2775000,
        projectedRoi: 2.15,
        projectedMroi: 1.48,
        projectedSaturationPct: 70.9,
      },
      {
        channel: 'Linear_TV',
        baselineSpend: 1800000,
        recommendedSpend: 1480000,
        spendDelta: -320000,
        spendDeltaPct: -17.78,
        projectedIncrementalRevenue: 2430000,
        projectedRoi: 1.64,
        projectedMroi: 1.54,
        projectedSaturationPct: 72.1,
      },
    ],
  },
  {
    id: 'Target_mROI_2_0_Flexible',
    label: 'Target mROI ≥ 2.0x Flexible ($11.74M)',
    description:
      'Efficiency-constrained flexible optimization trimming spend on saturated channels until every dollar meets or approaches a 2.0x marginal return floor.',
    totalSpend: 11740000,
    spendDeltaVsBaseline: -260000,
    projectedIncrementalRevenue: 41324800,
    revenueLiftVsBaseline: 1284800,
    revenueLiftPct: 3.21,
    blendedRoi: 3.52,
    targetMroiFloor: 2.0,
    allocations: [
      {
        channel: 'YouTube',
        baselineSpend: 2400000,
        recommendedSpend: 3290000,
        spendDelta: 890000,
        spendDeltaPct: 37.08,
        projectedIncrementalRevenue: 12248000,
        projectedRoi: 3.72,
        projectedMroi: 2.3,
        projectedSaturationPct: 58.6,
      },
      {
        channel: 'Search_NonBrand',
        baselineSpend: 2600000,
        recommendedSpend: 3260000,
        spendDelta: 660000,
        spendDeltaPct: 25.38,
        projectedIncrementalRevenue: 11606800,
        projectedRoi: 3.56,
        projectedMroi: 2.14,
        projectedSaturationPct: 62.8,
      },
      {
        channel: 'Search_Brand',
        baselineSpend: 1600000,
        recommendedSpend: 1210000,
        spendDelta: -390000,
        spendDeltaPct: -24.38,
        projectedIncrementalRevenue: 7544000,
        projectedRoi: 6.23,
        projectedMroi: 2.41,
        projectedSaturationPct: 74.1,
      },
      {
        channel: 'Paid_Social',
        baselineSpend: 2100000,
        recommendedSpend: 1720000,
        spendDelta: -380000,
        spendDeltaPct: -18.1,
        projectedIncrementalRevenue: 5136000,
        projectedRoi: 2.99,
        projectedMroi: 2.13,
        projectedSaturationPct: 63.7,
      },
      {
        channel: 'DV360_Display',
        baselineSpend: 1500000,
        recommendedSpend: 1040000,
        spendDelta: -460000,
        spendDeltaPct: -30.67,
        projectedIncrementalRevenue: 2394000,
        projectedRoi: 2.3,
        projectedMroi: 2.02,
        projectedSaturationPct: 57.6,
      },
      {
        channel: 'Linear_TV',
        baselineSpend: 1800000,
        recommendedSpend: 1220000,
        spendDelta: -580000,
        spendDeltaPct: -32.22,
        projectedIncrementalRevenue: 2396000,
        projectedRoi: 1.96,
        projectedMroi: 2.01,
        projectedSaturationPct: 55.2,
      },
    ],
  },
];

// Deterministic generator for meridian_response_curves.csv (Hill curves across 0.1x to 2.0x spend)
export function buildResponseCurvesCsv(): string {
  const header =
    'channel,spend_multiplier,spend,incremental_revenue,roi,mroi,saturation_pct,is_current_spend';
  const rows: string[] = [header];
  const multipliers = [
    0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0,
  ];

  for (const ch of DEFAULT_MODEL_SUMMARY.channels) {
    const s = ch.hillSlopeS;
    const k = ch.hillHalfSatK;
    const beta = ch.hillMaxBeta;
    for (const mult of multipliers) {
      const spend = Math.round(ch.historicalSpend * mult);
      const xS = Math.pow(spend, s);
      const kS = Math.pow(k, s);
      const denom = xS + kS;
      const sat = denom > 0 ? xS / denom : 0;
      const rev = beta * sat;
      const roi = spend > 0 ? rev / spend : 0;
      const mroi =
        spend > 0
          ? beta * ((s * Math.pow(spend, s - 1) * kS) / Math.pow(denom, 2))
          : 0;
      rows.push(
        [
          ch.channel,
          mult.toFixed(2),
          spend.toFixed(2),
          rev.toFixed(2),
          roi.toFixed(4),
          mroi.toFixed(4),
          (sat * 100).toFixed(2),
          mult === 1.0 ? 'true' : 'false',
        ].join(',')
      );
    }
  }
  return rows.join('\n');
}

// Deterministic builder for the 104-week clean and raw feeds so totals reconcile cleanly to $12.0M
export function buildCanonicalAndRawFeeds(): {
  rawFeedCsv: string;
  cleanFeedCsv: string;
} {
  const weeks = getCanonical104Weeks();

  // Channel baseline weights & CPM/CVR characteristics
  const channelSpecs: Record<
    CanonicalChannel,
    { totalSpend: number; cpm: number; cvrPerSpend: number; roasFactor: number }
  > = {
    YouTube: { totalSpend: 2400000, cpm: 13.4, cvrPerSpend: 0.022, roasFactor: 4.12 },
    Search_NonBrand: { totalSpend: 2600000, cpm: 36.8, cvrPerSpend: 0.029, roasFactor: 3.85 },
    Search_Brand: { totalSpend: 1600000, cpm: 28.5, cvrPerSpend: 0.044, roasFactor: 5.19 },
    Paid_Social: { totalSpend: 2100000, cpm: 16.2, cvrPerSpend: 0.019, roasFactor: 2.78 },
    DV360_Display: { totalSpend: 1500000, cpm: 7.4, cvrPerSpend: 0.011, roasFactor: 2.04 },
    Linear_TV: { totalSpend: 1800000, cpm: 22.0, cvrPerSpend: 0.009, roasFactor: 1.63 },
  };

  // Channel-specific flighting waves so pairwise spend correlations remain realistic (< 0.80)
  // while preserving proportional Black Friday surges (2025-11-24, 2026-11-23)
  const channelPhase: Record<CanonicalChannel, { phase: number; amp: number; burstMod: number }> = {
    YouTube: { phase: -0.4, amp: 0.24, burstMod: 3 },
    Search_NonBrand: { phase: 0.3, amp: 0.22, burstMod: 5 },
    Search_Brand: { phase: 1.1, amp: 0.16, burstMod: 4 },
    Paid_Social: { phase: 2.1, amp: 0.28, burstMod: 2 },
    DV360_Display: { phase: -1.4, amp: 0.26, burstMod: 6 },
    Linear_TV: { phase: 2.8, amp: 0.32, burstMod: 7 },
  };

  const channelPartnerMap: Record<CanonicalChannel, string> = {
    YouTube: 'Google_Ads_API',
    Search_Brand: 'Google_Ads_API',
    Search_NonBrand: 'Google_Ads_API',
    DV360_Display: 'DV360_BidManager_Report',
    Paid_Social: 'Meta_Ads_Export',
    Linear_TV: 'Agency_TV_PostLog_CSV',
  };

  const cleanHeader =
    'week_start,channel,spend,spend_unit,impressions,impression_unit,conversions,revenue';
  const rawHeader =
    'week_start,channel,source_partner,spend,spend_unit,impressions,impression_unit,conversions,revenue';

  const cleanLines: string[] = [cleanHeader];
  const rawLines: string[] = [rawHeader];

  // Channel name drift injections for specific weeks so all 6 drifted names appear in raw CSV
  const driftSchedule: Record<string, Partial<Record<CanonicalChannel, string>>> = {
    '2025-03-10': { Search_NonBrand: 'Google_Search_NB' },
    '2025-05-19': { YouTube: 'YT_Video' },
    '2025-07-14': { Paid_Social: 'Meta_Social' },
    '2025-09-08': { DV360_Display: 'DV360 - Display' },
    '2026-01-19': { YouTube: 'youtube ' }, // trailing space!
    '2026-03-02': { DV360_Display: 'Programmatic_Display' },
    '2026-05-11': { Search_NonBrand: 'Google_Search_NB', Paid_Social: 'Meta_Social' },
    '2026-11-02': { YouTube: 'YT_Video', DV360_Display: 'DV360 - Display' },
  };

  for (const ch of CANONICAL_CHANNELS) {
    const spec = channelSpecs[ch];
    const flight = channelPhase[ch];
    const weights = weeks.map((w, idx) => {
      const month = parseInt(w.slice(5, 7), 10);
      let weight =
        0.85 +
        flight.amp * Math.sin(((idx % 52) / 52) * Math.PI * 2 + flight.phase) +
        (idx % flight.burstMod === 0 ? 0.14 : -0.04);
      if (ch === 'Search_NonBrand' && (month === 4 || month === 5)) weight *= 1.18;
      if (ch === 'Linear_TV' && (month === 1 || month === 10 || month === 11)) weight *= 1.2;
      if (w === '2025-11-24' || w === '2026-11-23') {
        weight = 2.68; // Verified Black Friday Seasonal Surge
      }
      return Math.max(0.35, weight);
    });
    const sumWeights = weights.reduce((a, b) => a + b, 0);

    // Compute raw weekly spends normalized to exact totalSpend
    const rawWeeklySpends = weights.map((w, idx) => {
      const week = weeks[idx];
      if (ch === 'Search_NonBrand' && week === '2026-04-13') {
        return 52099.7; // Normal ~$52k for Search_NonBrand spring week; 10x anomaly becomes $520,997
      }
      return (spec.totalSpend * w) / sumWeights;
    });

    // Re-normalize non-pinned weeks so exact total equals spec.totalSpend
    if (ch === 'Search_NonBrand') {
      const pinnedIdx = weeks.indexOf('2026-04-13');
      const pinnedVal = rawWeeklySpends[pinnedIdx];
      const otherSum = rawWeeklySpends.reduce(
        (acc, v, i) => (i === pinnedIdx ? acc : acc + v),
        0
      );
      const targetOther = spec.totalSpend - pinnedVal;
      for (let i = 0; i < rawWeeklySpends.length; i++) {
        if (i !== pinnedIdx) {
          rawWeeklySpends[i] = (rawWeeklySpends[i] / otherSum) * targetOther;
        }
      }
    }

    for (let i = 0; i < weeks.length; i++) {
      const week = weeks[i];
      const spend = Math.round(rawWeeklySpends[i] * 100) / 100;
      const impressions = Math.round((spend / spec.cpm) * 1000);
      const conversions = Math.max(12, Math.round(spend * spec.cvrPerSpend));
      const revenue = Math.round(spend * spec.roasFactor * 100) / 100;

      // Clean row always present
      cleanLines.push(
        `${week},${ch},${spend.toFixed(2)},USD,${impressions},IMPRESSIONS,${conversions},${revenue.toFixed(2)}`
      );

      // Missing period injections in raw CSV
      if (
        (ch === 'DV360_Display' && (week === '2026-06-08' || week === '2026-06-15')) ||
        (ch === 'Paid_Social' && week === '2026-09-14')
      ) {
        continue; // omitted in raw feed
      }

      let rawChannel: string = driftSchedule[week]?.[ch] ?? ch;
      let rawSpend = spend;
      let spendUnit = 'USD';
      let rawImpressions = impressions;
      let impressionUnit = 'IMPRESSIONS';

      // 1. Unit Mismatch: USD_MICROS on YouTube (Oct 2026)
      if (ch === 'YouTube' && week.startsWith('2026-10-')) {
        rawSpend = Math.round(spend * 1_000_000);
        spendUnit = 'USD_MICROS';
      }

      // 2. Unit Mismatch: IMPRESSIONS_K on DV360_Display (Aug 2026)
      if (ch === 'DV360_Display' && week.startsWith('2026-08-')) {
        rawImpressions = Math.round((impressions / 1000) * 100) / 100;
        impressionUnit = 'IMPRESSIONS_K';
      }

      // 3. 10x Spend Anomaly: Search_NonBrand on 2026-04-13 ($520,997 vs ~$52k normal, impressions flat)
      if (ch === 'Search_NonBrand' && week === '2026-04-13') {
        rawSpend = 520997.0;
      }

      const partner = channelPartnerMap[ch];
      const rawLine = `${week},${rawChannel},${partner},${rawSpend.toFixed(2)},${spendUnit},${rawImpressions},${impressionUnit},${conversions},${revenue.toFixed(2)}`;
      rawLines.push(rawLine);

      // 5a. Duplicate Row: Linear_TV duplicate on 2026-08-03
      if (ch === 'Linear_TV' && week === '2026-08-03') {
        rawLines.push(rawLine);
      }

      // 5b. Billing Adjustment: DV360_Billing_Adjustment (-$4,200 on 2026-07-20)
      if (ch === 'DV360_Display' && week === '2026-07-20') {
        rawLines.push(
          `2026-07-20,DV360_Billing_Adjustment,DV360_Billing_Adjustment,-4200.00,USD,0,IMPRESSIONS,0,0.00`
        );
      }
    }
  }

  return {
    rawFeedCsv: rawLines.join('\n'),
    cleanFeedCsv: cleanLines.join('\n'),
  };
}

let cachedDefaultDataset: TrackBDataset | null = null;

export function getDefaultTrackBDataset(): TrackBDataset {
  if (cachedDefaultDataset) return cachedDefaultDataset;
  const { rawFeedCsv, cleanFeedCsv } = buildCanonicalAndRawFeeds();
  const responseCurvesCsv = buildResponseCurvesCsv();
  cachedDefaultDataset = {
    rawFeedCsv,
    cleanFeedCsv,
    modelSummary: DEFAULT_MODEL_SUMMARY,
    responseCurvesCsv,
    budgetScenarios: DEFAULT_BUDGET_SCENARIOS,
    sourceLabels: {
      rawFeed: 'mmm_weekly_media_feed_raw.csv (Built-in Track B)',
      cleanFeed: 'meridian_input_weekly_clean.csv (Built-in Track B)',
      modelSummary: 'meridian_model_summary_metrics.json (Built-in Track B)',
      responseCurves: 'meridian_response_curves.csv (Built-in Track B)',
      budgetScenarios: 'meridian_budget_scenarios.json (Built-in Track B)',
    },
  };
  return cachedDefaultDataset;
}

export const DEFAULT_VALIDATION_EXPERIMENTS: ValidationExperiment[] = [
  {
    id: 'exp-yt-geolift',
    scenarioId: 'Fixed_Budget_Optimal',
    channel: 'YouTube',
    title: '4-Week YouTube Scale Geo-Lift Holdout Test',
    methodology: 'Matched-Market Geo-Lift (12 test vs. 12 control DMAs)',
    durationWeeks: 4,
    targetSpendShift: '+$840k (+35.0%) upper-funnel allocation',
    successCriterion: 'Observed incremental iROAS ≥ 2.34x (within 90% CI [2.54–3.51] at baseline)',
    owner: 'Spark Foundry Video & Measurement Team',
    status: 'Proposed',
    notes: 'Validates whether Meridian headroom (47.3% saturated, 0.45 adstock decay) holds under +35% budget expansion.',
  },
  {
    id: 'exp-nb-search-lift',
    scenarioId: 'Fixed_Budget_Optimal',
    channel: 'Search_NonBrand',
    title: '4-Week Non-Brand Search Geo-Split Incrementality Test',
    methodology: 'Regional Bid-Cap Lift Experiment (8 growth vs. 8 holdout DMAs)',
    durationWeeks: 4,
    targetSpendShift: '+$610k (+23.5%) demand-capture shift',
    successCriterion: 'Incremental mROI ≥ 2.18x without cannibalizing organic search',
    owner: 'Search Activation Lead',
    status: 'Proposed',
    notes: 'Confirms whether non-brand demand expansion clears 2.0x floor while differentiating platform ROAS (6.10x) vs. causal mROI (2.58x).',
  },
  {
    id: 'exp-brand-holdout',
    scenarioId: 'Fixed_Budget_Optimal',
    channel: 'Search_Brand',
    title: 'Brand Search Down-Weight Holdout Calibration',
    methodology: '2-Week Controlled Brand Keyword Suppression in Low-Competition DMAs',
    durationWeeks: 2,
    targetSpendShift: '-$340k (-21.3%) saturation trim',
    successCriterion: 'Organic click recapture ≥ 70% (confirming Brand Search Trap at 81.9% saturation)',
    owner: 'SEM & Analytics Lead',
    status: 'Proposed',
    notes: 'Reconciles Google Ads 11.80x ROAS against Meridian 1.55x mROI and gqv_brand_index baseline.',
  },
  {
    id: 'exp-tv-dark-market',
    scenarioId: 'Fixed_Budget_Optimal',
    channel: 'Linear_TV',
    title: 'Linear TV Heavy-Down / Dark-Market Carryover Audit',
    methodology: '6-Week Regional Weight Reduction & Adstock Decay Check',
    durationWeeks: 6,
    targetSpendShift: '-$420k (-23.3%) reduction from 0.85x mROI [0.71–0.98]',
    successCriterion: 'Confirm net revenue neutrality outside peak Q4 retail windows',
    owner: 'Video Investment & Econometrics',
    status: 'Proposed',
    notes: 'Tests whether reducing sub-break-even TV (2.17% revenue share) preserves 0.60 adstock carryover via YouTube.',
  },
  {
    id: 'exp-growth-15-calibration',
    scenarioId: 'Growth_Plus_15pct_Optimal',
    channel: 'Cross-Channel',
    title: 'Q3 +15% Expansion Geo-Lift & Saturation Checkpoint',
    methodology: 'Multi-Cell Geo Experiment (+$1.42M YouTube, +$1.08M Non-Brand)',
    durationWeeks: 6,
    targetSpendShift: '+$1.80M net expansion ($13.80M total)',
    successCriterion: 'Blended incremental ROI ≥ 3.25x with marginal ROI ≥ 1.88x',
    owner: 'Spark Foundry Group Director',
    status: 'Proposed',
    notes: 'Required before locking +59.2% YouTube expansion above standard +35% constraint guardrail.',
  },
  {
    id: 'exp-mroi-floor-guard',
    scenarioId: 'Target_mROI_2_0_Flexible',
    channel: 'Cross-Channel',
    title: '2.0x Marginal ROI Floor Calibration Audit',
    methodology: 'Bi-Weekly Spend Elasticity & Platform-to-Meridian Reconciliation',
    durationWeeks: 4,
    targetSpendShift: '-$260k net trim ($11.74M total, 3.52x blended ROI)',
    successCriterion: 'All 6 channels sustain mROI ≥ 2.00x in refreshed Meridian posterior',
    owner: 'MMM Principal & Finance Partner',
    status: 'Proposed',
    notes: 'Pairs Display (-30.7%) and Linear TV (-32.2%) trims with bi-weekly conversion lift monitoring.',
  },
];

