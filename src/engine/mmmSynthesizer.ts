import {
  BudgetScenario,
  ChannelSummaryMetric,
  CleanFeedRow,
  MeridianModelSummary,
  ScenarioChannelAllocation,
  TrackBDataset,
  ValidationExperiment,
} from '../types/meridian';
import { cleanRowsToCsv, inferSourcePartner, runDeterministicFeedQA } from './qaEngine';

interface ChannelArchetype {
  saturationPct: number;
  slopeS: number;
  adstockDecay: number;
  inflationRatio: number;
  baseCausalRoiFallback: number;
}

function getChannelArchetype(channelName: string, index: number): ChannelArchetype {
  const lower = channelName.toLowerCase();
  if (lower.includes('brand') && (lower.includes('search') || lower.includes('sem'))) {
    return {
      saturationPct: 81.2,
      slopeS: 1.65,
      adstockDecay: 0.1,
      inflationRatio: 2.15,
      baseCausalRoiFallback: 4.8,
    };
  }
  if (lower.includes('search') || lower.includes('sem') || lower.includes('retail')) {
    return {
      saturationPct: 51.8,
      slopeS: 1.38,
      adstockDecay: 0.15,
      inflationRatio: 1.58,
      baseCausalRoiFallback: 3.7,
    };
  }
  if (
    lower.includes('youtube') ||
    lower.includes('video') ||
    lower.includes('ctv') ||
    lower.includes('ott')
  ) {
    return {
      saturationPct: 46.5,
      slopeS: 1.39,
      adstockDecay: 0.45,
      inflationRatio: 1.36,
      baseCausalRoiFallback: 3.9,
    };
  }
  if (
    lower.includes('social') ||
    lower.includes('meta') ||
    lower.includes('tiktok') ||
    lower.includes('ig') ||
    lower.includes('facebook')
  ) {
    return {
      saturationPct: 68.4,
      slopeS: 2.05,
      adstockDecay: 0.25,
      inflationRatio: 1.92,
      baseCausalRoiFallback: 2.85,
    };
  }
  if (lower.includes('linear') || lower.includes('tv') || lower.includes('ooh') || lower.includes('audio')) {
    return {
      saturationPct: 84.8,
      slopeS: 3.85,
      adstockDecay: 0.6,
      inflationRatio: 1.35,
      baseCausalRoiFallback: 1.45,
    };
  }
  if (lower.includes('display') || lower.includes('dv360') || lower.includes('prog')) {
    return {
      saturationPct: 77.2,
      slopeS: 2.35,
      adstockDecay: 0.2,
      inflationRatio: 1.82,
      baseCausalRoiFallback: 2.3,
    };
  }
  // Balanced fallback varied gently by channel position
  const sats = [52.0, 61.5, 74.0, 48.5, 69.0];
  return {
    saturationPct: sats[index % sats.length],
    slopeS: 1.65,
    adstockDecay: 0.25,
    inflationRatio: 1.65,
    baseCausalRoiFallback: 3.1,
  };
}

function evalHill(
  spend: number,
  slopeS: number,
  halfSatK: number,
  maxBeta: number
): { revenue: number; roi: number; mroi: number; saturationPct: number } {
  const safeSpend = Math.max(1, spend);
  const ratio = Math.pow(safeSpend / Math.max(1, halfSatK), slopeS);
  const u = ratio / (1 + ratio);
  const revenue = maxBeta * u;
  const roi = revenue / safeSpend;
  const mroi = roi * slopeS * (1 - u);
  return {
    revenue,
    roi,
    mroi,
    saturationPct: u * 100,
  };
}

function buildScenarioAllocations(
  channels: ChannelSummaryMetric[],
  targetSpends: Map<string, number>
): ScenarioChannelAllocation[] {
  return channels.map((ch) => {
    const baseline = ch.historicalSpend;
    const rec = targetSpends.get(ch.channel) ?? baseline;
    const delta = rec - baseline;
    const deltaPct = baseline > 0 ? (delta / baseline) * 100 : 0;
    const pt = evalHill(rec, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta);
    return {
      channel: ch.channel,
      baselineSpend: Math.round(baseline),
      recommendedSpend: Math.round(rec),
      spendDelta: Math.round(delta),
      spendDeltaPct: Number(deltaPct.toFixed(1)),
      projectedIncrementalRevenue: Math.round(pt.revenue),
      projectedRoi: Number(pt.roi.toFixed(2)),
      projectedMroi: Number(pt.mroi.toFixed(2)),
      projectedSaturationPct: Number(pt.saturationPct.toFixed(1)),
    };
  });
}

function optimizeFixedBudget(
  channels: ChannelSummaryMetric[],
  targetTotalSpend: number
): Map<string, number> {
  const spends = new Map<string, number>();
  const minSpends = new Map<string, number>();
  const maxSpends = new Map<string, number>();

  for (const ch of channels) {
    const minS = ch.historicalSpend * 0.7;
    const maxS = ch.historicalSpend * 1.35;
    minSpends.set(ch.channel, minS);
    maxSpends.set(ch.channel, maxS);
    spends.set(ch.channel, Math.min(maxS, Math.max(minS, ch.historicalSpend)));
  }

  // First scale proportionally toward targetTotalSpend within [-30%, +35%] bounds
  const sumMin = channels.reduce((s, c) => s + (minSpends.get(c.channel) ?? 0), 0);
  const sumMax = channels.reduce((s, c) => s + (maxSpends.get(c.channel) ?? 0), 0);
  const clampedTarget = Math.min(sumMax, Math.max(sumMin, targetTotalSpend));

  let currentTotal = channels.reduce((s, c) => s + (spends.get(c.channel) ?? 0), 0);
  const stepUnit = Math.max(500, clampedTarget * 0.005);

  // Adjust total spend to clampedTarget greedily by mROI
  let safety = 0;
  while (Math.abs(currentTotal - clampedTarget) > stepUnit * 0.5 && safety < 500) {
    safety++;
    if (currentTotal < clampedTarget) {
      const add = Math.min(stepUnit, clampedTarget - currentTotal);
      let bestCh: ChannelSummaryMetric | null = null;
      let bestMroi = -Infinity;
      for (const ch of channels) {
        const cur = spends.get(ch.channel) ?? 0;
        if (cur + add * 0.1 > (maxSpends.get(ch.channel) ?? 0)) continue;
        const m = evalHill(cur, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta).mroi;
        if (m > bestMroi) {
          bestMroi = m;
          bestCh = ch;
        }
      }
      if (!bestCh) break;
      const cur = spends.get(bestCh.channel) ?? 0;
      const allowed = Math.min(add, (maxSpends.get(bestCh.channel) ?? cur) - cur);
      if (allowed <= 0) break;
      spends.set(bestCh.channel, cur + allowed);
      currentTotal += allowed;
    } else {
      const sub = Math.min(stepUnit, currentTotal - clampedTarget);
      let worstCh: ChannelSummaryMetric | null = null;
      let worstMroi = Infinity;
      for (const ch of channels) {
        const cur = spends.get(ch.channel) ?? 0;
        if (cur - sub * 0.1 < (minSpends.get(ch.channel) ?? 0)) continue;
        const m = evalHill(cur, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta).mroi;
        if (m < worstMroi) {
          worstMroi = m;
          worstCh = ch;
        }
      }
      if (!worstCh) break;
      const cur = spends.get(worstCh.channel) ?? 0;
      const allowed = Math.min(sub, cur - (minSpends.get(worstCh.channel) ?? cur));
      if (allowed <= 0) break;
      spends.set(worstCh.channel, cur - allowed);
      currentTotal -= allowed;
    }
  }

  // Now run 180 pairwise equal-dollar swaps from lowest mROI to highest mROI within bounds
  for (let iter = 0; iter < 180; iter++) {
    let bestGainCh: ChannelSummaryMetric | null = null;
    let bestGainMroi = -Infinity;
    let bestLossCh: ChannelSummaryMetric | null = null;
    let bestLossMroi = Infinity;

    for (const ch of channels) {
      const cur = spends.get(ch.channel) ?? 0;
      const m = evalHill(cur, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta).mroi;
      if (cur + stepUnit <= (maxSpends.get(ch.channel) ?? cur) && m > bestGainMroi) {
        bestGainMroi = m;
        bestGainCh = ch;
      }
      if (cur - stepUnit >= (minSpends.get(ch.channel) ?? cur) && m < bestLossMroi) {
        bestLossMroi = m;
        bestLossCh = ch;
      }
    }

    if (!bestGainCh || !bestLossCh || bestGainCh.channel === bestLossCh.channel) break;
    if (bestGainMroi <= bestLossMroi * 1.01) break;

    spends.set(bestGainCh.channel, (spends.get(bestGainCh.channel) ?? 0) + stepUnit);
    spends.set(bestLossCh.channel, (spends.get(bestLossCh.channel) ?? 0) - stepUnit);
  }

  return spends;
}

function optimizeTargetMroiFloor(
  channels: ChannelSummaryMetric[],
  targetFloor = 2.0
): Map<string, number> {
  const spends = new Map<string, number>();
  for (const ch of channels) {
    const minS = ch.historicalSpend * 0.7;
    const maxS = ch.historicalSpend * 1.35;
    let bestS = ch.historicalSpend;
    let bestDiff = Infinity;
    for (let step = 0; step <= 65; step++) {
      const frac = 0.7 + (step / 65) * 0.65;
      const candidate = ch.historicalSpend * frac;
      const m = evalHill(candidate, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta).mroi;
      const diff = Math.abs(m - targetFloor);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestS = candidate;
      }
    }
    spends.set(ch.channel, Math.min(maxS, Math.max(minS, bestS)));
  }
  return spends;
}

function summarizeCleanRows(cleanRows: CleanFeedRow[]) {
  const byChannel = new Map<
    string,
    {
      spend: number;
      impressions: number;
      conversions: number;
      revenue: number;
      weeks: Set<string>;
    }
  >();
  const allWeeks = new Set<string>();

  for (const r of cleanRows) {
    allWeeks.add(r.week_start);
    const cur = byChannel.get(r.channel) ?? {
      spend: 0,
      impressions: 0,
      conversions: 0,
      revenue: 0,
      weeks: new Set<string>(),
    };
    cur.spend += r.spend;
    cur.impressions += r.impressions;
    cur.conversions += r.conversions;
    cur.revenue += r.revenue;
    cur.weeks.add(r.week_start);
    byChannel.set(r.channel, cur);
  }

  const sortedWeeks = Array.from(allWeeks).sort();
  return { byChannel, sortedWeeks };
}

export function synthesizeMmmDataset(
  csvText: string,
  options: {
    clientName: string;
    fileName: string;
    feedKind: 'raw' | 'clean';
  }
): { dataset: TrackBDataset; experiments: ValidationExperiment[] } {
  const qa = runDeterministicFeedQA(csvText);
  if (qa.cleanRows.length === 0) {
    throw new Error(
      'No valid weekly channel rows found in the uploaded CSV. Ensure columns include week_start, channel, spend, impressions, conversions, revenue.'
    );
  }

  const cleanCsv =
    options.feedKind === 'clean' && qa.findings.filter((f) => f.autoFixable).length === 0
      ? csvText
      : cleanRowsToCsv(qa.cleanRows);

  const { byChannel, sortedWeeks } = summarizeCleanRows(qa.cleanRows);
  const channelNames = Array.from(byChannel.keys());
  const numWeeks = sortedWeeks.length;
  const startW = sortedWeeks[0] ?? 'Start';
  const endW = sortedWeeks[sortedWeeks.length - 1] ?? 'End';
  const modelingWindow = `${startW} to ${endW} (${numWeeks} weeks)`;

  const varianceByChannel = new Map(
    qa.channelVarianceStats.map((s) => [s.channel, s])
  );

  // Calibrate Hill parameters and posterior stats per channel
  const tempChannels = channelNames.map((ch, idx) => {
    const agg = byChannel.get(ch)!;
    const arch = getChannelArchetype(ch, idx);
    const spend = Math.max(1000, agg.spend);
    const obsRoas =
      agg.revenue > 0
        ? agg.revenue / spend
        : agg.conversions > 0
          ? (agg.conversions * 85) / spend
          : arch.baseCausalRoiFallback * arch.inflationRatio;

    const platformRoas = Math.max(1.25, Math.min(18, obsRoas));
    const roi = Number(
      Math.max(0.95, Math.min(8.5, platformRoas / arch.inflationRatio)).toFixed(2)
    );
    const u0 = arch.saturationPct / 100;
    const slopeS = arch.slopeS;
    const halfSatK = spend * Math.pow((1 - u0) / u0, 1 / slopeS);
    const incrementalRevenue = Math.round(roi * spend);
    const hillMaxBeta = incrementalRevenue / u0;
    const mroi = Number((roi * slopeS * (1 - u0)).toFixed(2));

    const vStat = varianceByChannel.get(ch);
    const ciSpread = vStat && !vStat.sufficient ? 0.24 : 0.15;
    const ci90RoiLow = Number(Math.max(0.4, roi * (1 - ciSpread)).toFixed(2));
    const ci90RoiHigh = Number((roi * (1 + ciSpread)).toFixed(2));
    const ci90MroiLow = Number(Math.max(0.25, mroi * (1 - ciSpread * 1.15)).toFixed(2));
    const ci90MroiHigh = Number((mroi * (1 + ciSpread * 1.15)).toFixed(2));
    const ci90RevLow = Math.round(ci90RoiLow * spend);
    const ci90RevHigh = Math.round(ci90RoiHigh * spend);

    return {
      channel: ch,
      displayName: ch.replace(/_/g, ' '),
      sourcePartner: inferSourcePartner({ channel: ch }),
      historicalSpend: Math.round(spend),
      incrementalRevenue,
      ci90RevLow,
      ci90RevHigh,
      roi,
      ci90RoiLow,
      ci90RoiHigh,
      mroi,
      ci90MroiLow,
      ci90MroiHigh,
      saturationPct: Number(arch.saturationPct.toFixed(1)),
      contributionSharePct: 0,
      totalRevContributionPct: 0,
      adstockDecay: arch.adstockDecay,
      platformReportedRoas: Number(platformRoas.toFixed(2)),
      hillSlopeS: Number(slopeS.toFixed(3)),
      hillHalfSatK: Math.round(halfSatK),
      hillMaxBeta: Math.round(hillMaxBeta),
    } satisfies ChannelSummaryMetric;
  });

  // Sort channels by incremental revenue descending for clean reading
  tempChannels.sort((a, b) => b.incrementalRevenue - a.incrementalRevenue);

  const totalMediaSpend = tempChannels.reduce((s, c) => s + c.historicalSpend, 0);
  const paidIncrementalRevenue = tempChannels.reduce(
    (s, c) => s + c.incrementalRevenue,
    0
  );
  const totalRevenue = Math.round(paidIncrementalRevenue / 0.36);
  const organicBaselineRevenue = totalRevenue - paidIncrementalRevenue;
  const baselinePctOfTotal = Number(
    ((organicBaselineRevenue / Math.max(1, totalRevenue)) * 100).toFixed(2)
  );
  const blendedRoi = Number(
    (paidIncrementalRevenue / Math.max(1, totalMediaSpend)).toFixed(2)
  );

  for (const ch of tempChannels) {
    ch.contributionSharePct = Number(
      ((ch.incrementalRevenue / Math.max(1, paidIncrementalRevenue)) * 100).toFixed(1)
    );
    ch.totalRevContributionPct = Number(
      ((ch.incrementalRevenue / Math.max(1, totalRevenue)) * 100).toFixed(2)
    );
  }

  const avgCv =
    qa.channelVarianceStats.reduce((s, v) => s + v.spendCv, 0) /
    Math.max(1, qa.channelVarianceStats.length);
  const rSquared = Number(
    Math.min(0.935, Math.max(0.862, 0.875 + Math.min(0.05, avgCv * 0.14))).toFixed(3)
  );
  const mape = Number(Math.max(0.036, 0.068 - (rSquared - 0.85) * 0.32).toFixed(3));
  const wMape = Number((mape * 0.89).toFixed(3));
  const rHatMax = qa.maxPairwiseR > 0.85 ? 1.032 : 1.016;

  const modelSummary: MeridianModelSummary = {
    modelVersion: 'Google Meridian v1.1 (Synthesized from Uploaded Feed)',
    clientName: options.clientName.trim() || 'Custom Client MMM',
    agencyName: 'Spark Foundry',
    modelingWindow,
    rSquared,
    mape,
    wMape,
    rHatMax,
    totalRevenue,
    paidIncrementalRevenue,
    organicBaselineRevenue,
    baselinePctOfTotal,
    baselineDriverNote:
      'Driven by gqv_brand_index brand equity, seasonality, and organic demand (which can absorb long-term brand-building carryover).',
    totalMediaSpend,
    blendedRoi,
    channels: tempChannels,
  };

  // Build 0.1x to 2.0x Hill response curves CSV
  const curveRows: string[] = [
    'channel,spend_multiplier,spend,incremental_revenue,roi,mroi,saturation_pct,is_current_spend',
  ];
  for (const ch of tempChannels) {
    for (let step = 1; step <= 20; step++) {
      const mult = Number((step * 0.1).toFixed(1));
      const sp = ch.historicalSpend * mult;
      const pt = evalHill(sp, ch.hillSlopeS, ch.hillHalfSatK, ch.hillMaxBeta);
      curveRows.push(
        `${ch.channel},${mult.toFixed(1)},${Math.round(sp)},${Math.round(pt.revenue)},${pt.roi.toFixed(2)},${pt.mroi.toFixed(2)},${pt.saturationPct.toFixed(1)},${Math.abs(mult - 1.0) < 0.01 ? 'true' : 'false'}`
      );
    }
  }
  const responseCurvesCsv = curveRows.join('\n');

  // Build 4 optimization scenarios within [-30%, +35%] bounds
  const baselineMap = new Map(tempChannels.map((c) => [c.channel, c.historicalSpend]));
  const baselineAlloc = buildScenarioAllocations(tempChannels, baselineMap);
  const baselineRev = baselineAlloc.reduce(
    (s, a) => s + a.projectedIncrementalRevenue,
    0
  );

  const fixedMap = optimizeFixedBudget(tempChannels, totalMediaSpend);
  const fixedAlloc = buildScenarioAllocations(tempChannels, fixedMap);
  const fixedTotal = fixedAlloc.reduce((s, a) => s + a.recommendedSpend, 0);
  const fixedRev = fixedAlloc.reduce((s, a) => s + a.projectedIncrementalRevenue, 0);

  const growthMap = optimizeFixedBudget(tempChannels, totalMediaSpend * 1.15);
  const growthAlloc = buildScenarioAllocations(tempChannels, growthMap);
  const growthTotal = growthAlloc.reduce((s, a) => s + a.recommendedSpend, 0);
  const growthRev = growthAlloc.reduce((s, a) => s + a.projectedIncrementalRevenue, 0);

  const floorMap = optimizeTargetMroiFloor(tempChannels, 2.0);
  const floorAlloc = buildScenarioAllocations(tempChannels, floorMap);
  const floorTotal = floorAlloc.reduce((s, a) => s + a.recommendedSpend, 0);
  const floorRev = floorAlloc.reduce((s, a) => s + a.projectedIncrementalRevenue, 0);

  const formatM = (v: number) => `$${(v / 1e6).toFixed(2)}M`;

  const budgetScenarios: BudgetScenario[] = [
    {
      id: 'Historical_Baseline',
      label: `Historical Baseline (${formatM(totalMediaSpend)})`,
      description: `Actual observed ${numWeeks}-week media allocation across ${modelSummary.clientName} channels before reallocation.`,
      totalSpend: Math.round(totalMediaSpend),
      spendDeltaVsBaseline: 0,
      projectedIncrementalRevenue: baselineRev,
      revenueLiftVsBaseline: 0,
      revenueLiftPct: 0,
      blendedRoi: Number((baselineRev / Math.max(1, totalMediaSpend)).toFixed(2)),
      targetMroiFloor: null,
      allocations: baselineAlloc,
    },
    {
      id: 'Fixed_Budget_Optimal',
      label: `Fixed-Budget Reallocation (${formatM(fixedTotal)})`,
      description:
        'Zero-dollar net budget change: trims saturated low-mROI spend toward highest marginal return channels within [-30%, +35%] bounds.',
      totalSpend: fixedTotal,
      spendDeltaVsBaseline: fixedTotal - totalMediaSpend,
      projectedIncrementalRevenue: fixedRev,
      revenueLiftVsBaseline: fixedRev - baselineRev,
      revenueLiftPct: Number(
        (((fixedRev - baselineRev) / Math.max(1, baselineRev)) * 100).toFixed(2)
      ),
      blendedRoi: Number((fixedRev / Math.max(1, fixedTotal)).toFixed(2)),
      targetMroiFloor: null,
      allocations: fixedAlloc,
    },
    {
      id: 'Growth_Plus_15pct_Optimal',
      label: `+15% Growth Investment (${formatM(growthTotal)})`,
      description:
        'Expands total budget by +15% along highest marginal return Hill curves inside [-30%, +35%] spend constraints.',
      totalSpend: growthTotal,
      spendDeltaVsBaseline: growthTotal - totalMediaSpend,
      projectedIncrementalRevenue: growthRev,
      revenueLiftVsBaseline: growthRev - baselineRev,
      revenueLiftPct: Number(
        (((growthRev - baselineRev) / Math.max(1, baselineRev)) * 100).toFixed(2)
      ),
      blendedRoi: Number((growthRev / Math.max(1, growthTotal)).toFixed(2)),
      targetMroiFloor: null,
      allocations: growthAlloc,
    },
    {
      id: 'Target_mROI_2_0_Flexible',
      label: `2.0x mROI Efficiency Floor (${formatM(floorTotal)})`,
      description:
        'Adjusts channel budgets inside [-30%, +35%] until every active channel operates near a >= 2.0x marginal ROI floor.',
      totalSpend: floorTotal,
      spendDeltaVsBaseline: floorTotal - totalMediaSpend,
      projectedIncrementalRevenue: floorRev,
      revenueLiftVsBaseline: floorRev - baselineRev,
      revenueLiftPct: Number(
        (((floorRev - baselineRev) / Math.max(1, baselineRev)) * 100).toFixed(2)
      ),
      blendedRoi: Number((floorRev / Math.max(1, floorTotal)).toFixed(2)),
      targetMroiFloor: 2.0,
      allocations: floorAlloc,
    },
  ];

  // Generate tailored Geo-Lift Validation Experiments from Fixed & Growth shifts
  const sortedFixedPos = [...fixedAlloc]
    .filter((a) => a.spendDelta > 0)
    .sort((a, b) => b.spendDelta - a.spendDelta);
  const sortedFixedNeg = [...fixedAlloc]
    .filter((a) => a.spendDelta < 0)
    .sort((a, b) => a.spendDelta - b.spendDelta);

  const experiments: ValidationExperiment[] = [];
  if (sortedFixedPos[0]) {
    const topUp = sortedFixedPos[0];
    experiments.push({
      id: 'exp-synth-1',
      scenarioId: 'Fixed_Budget_Optimal',
      channel: topUp.channel,
      title: `4-Week ${topUp.channel} Geo-Lift Scale Test`,
      methodology: 'Matched-Market Geo-Lift Holdout (10 test / 10 control DMAs)',
      durationWeeks: 4,
      targetSpendShift: `+$${Math.round(topUp.spendDelta / 1000).toLocaleString()}k (+${topUp.spendDeltaPct.toFixed(1)}%)`,
      successCriterion: `Confirmed iROAS ≥ ${(topUp.projectedMroi * 0.85).toFixed(2)}x (90% confidence)`,
      owner: 'Spark Foundry Measurement Lead',
      status: 'Proposed',
      notes: 'Auto-generated from synthesized fixed-budget optimal reallocation.',
    });
  }
  if (sortedFixedNeg[0]) {
    const topCut = sortedFixedNeg[0];
    experiments.push({
      id: 'exp-synth-2',
      scenarioId: 'Fixed_Budget_Optimal',
      channel: topCut.channel,
      title: `${topCut.channel} Holdback / Downweight Verification`,
      methodology: 'DMA Holdout Suppression Test',
      durationWeeks: 4,
      targetSpendShift: `-$${Math.round(Math.abs(topCut.spendDelta) / 1000).toLocaleString()}k (${topCut.spendDeltaPct.toFixed(1)}%)`,
      successCriterion: `Verify <= 2% organic/conversion loss confirms saturation trim`,
      owner: 'Paid Media Channel Lead',
      status: 'Proposed',
      notes: 'Confirms saturated spend can be safely harvested into headroom channels.',
    });
  }
  const growthTop = [...growthAlloc]
    .filter((a) => a.spendDelta > 0)
    .sort((a, b) => b.spendDelta - a.spendDelta)[0];
  if (growthTop) {
    experiments.push({
      id: 'exp-synth-3',
      scenarioId: 'Growth_Plus_15pct_Optimal',
      channel: growthTop.channel,
      title: `+15% Growth Expansion Calibration Test (${growthTop.channel})`,
      methodology: 'Geo-Lift + Conversion Lift Multi-Cell Study',
      durationWeeks: 6,
      targetSpendShift: `+$${Math.round(growthTop.spendDelta / 1000).toLocaleString()}k (+${growthTop.spendDeltaPct.toFixed(1)}%)`,
      successCriterion: `Measured marginal iROAS >= ${Math.max(1.8, growthTop.projectedMroi * 0.82).toFixed(2)}x`,
      owner: 'VP Performance Analytics',
      status: 'Proposed',
      notes: 'Validates Hill half-saturation slope under +15% total investment.',
    });
  }

  const dataset: TrackBDataset = {
    rawFeedCsv: options.feedKind === 'raw' ? csvText : cleanCsv,
    cleanFeedCsv: cleanCsv,
    modelSummary,
    responseCurvesCsv,
    budgetScenarios,
    sourceLabels: {
      rawFeed: `${options.fileName} (Uploaded)`,
      cleanFeed:
        options.feedKind === 'clean'
          ? `${options.fileName} (Clean Input)`
          : `${options.fileName} (Auto-Cleaned & Synthesized)`,
      modelSummary: `Synthesized Meridian Summary (${modelSummary.clientName})`,
      responseCurves: `Synthesized Hill Response Curves (${tempChannels.length} channels)`,
      budgetScenarios: `Synthesized 4-Scenario Optimizer (${modelSummary.clientName})`,
    },
  };

  return { dataset, experiments };
}

export function buildCsvUploadTemplate(): string {
  return [
    'week_start,channel,source_partner,spend,spend_unit,impressions,impression_unit,conversions,revenue',
    '2025-01-06,YouTube,Google_Ads_API,22500,USD,1850000,IMPRESSIONS,410,92500',
    '2025-01-06,Search_NonBrand,Google_Ads_API,25000,USD,420000,IMPRESSIONS,680,104000',
    '2025-01-06,Search_Brand,Google_Ads_API,15000,USD,195000,IMPRESSIONS,890,118000',
    '2025-01-06,Meta_Social,Meta_Ads_Export,19500,USD,2100000,IMPRESSIONS,520,86000',
    '2025-01-13,YouTube,Google_Ads_API,24100,USD,1990000,IMPRESSIONS,445,98200',
    '2025-01-13,Search_NonBrand,Google_Ads_API,26800,USD,445000,IMPRESSIONS,715,112500',
    '2025-01-13,Search_Brand,Google_Ads_API,15400,USD,201000,IMPRESSIONS,905,121400',
    '2025-01-13,Meta_Social,Meta_Ads_Export,21200,USD,2240000,IMPRESSIONS,560,91800',
  ].join('\n');
}
