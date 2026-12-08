import {
  BudgetScenario,
  CANONICAL_CHANNELS,
  CanonicalChannel,
  MeridianModelSummary,
  RawFeedRow,
  ResponseCurvePoint,
} from '../types/meridian';

export function parseCsvLines(csvText: string): string[][] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);

  return lines.map((line) => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  });
}

export function parseRawFeedCsv(csvText: string): RawFeedRow[] {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());

  const idxWeek = header.findIndex(
    (h) => h.includes('week') || h === 'date' || h === 'period' || h === 'week_start'
  );
  const idxChannel = header.findIndex(
    (h) => h === 'channel' || h.includes('channel') || h === 'medium' || h === 'platform'
  );
  const idxPartner = header.findIndex(
    (h) => h === 'source_partner' || h.includes('partner') || h === 'source'
  );
  const idxSpend = header.findIndex(
    (h) => h === 'spend' || h.includes('spend') || h.includes('cost') || h.includes('media_cost')
  );
  const idxSpendUnit = header.findIndex((h) => h === 'spend_unit');
  const idxImpr = header.findIndex((h) => h.includes('impression') || h === 'impr');
  const idxImprUnit = header.findIndex((h) => h === 'impression_unit');
  const idxConv = header.findIndex((h) => h.includes('conversion') || h === 'conv' || h === 'orders');
  const idxRev = header.findIndex((h) => h.includes('revenue') || h === 'sales' || h === 'rev');
  const idxGeo = header.findIndex(
    (h) => h === 'geo' || h === 'market' || h === 'dma' || h === 'region'
  );

  const parsed: RawFeedRow[] = [];
  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 3) continue;
    const rawChannel = idxChannel >= 0 ? cols[idxChannel] : '';
    const week = idxWeek >= 0 ? cols[idxWeek].trim().slice(0, 10) : '';
    if (!week) continue;

    const cleanNum = (val: string | undefined) =>
      parseFloat((val ?? '').replace(/[$,\s]/g, '')) || 0;

    parsed.push({
      rowIndex: i,
      week_start: week,
      channel: rawChannel, // preserve trailing spaces intentionally for QA drift detection!
      source_partner: idxPartner >= 0 ? cols[idxPartner]?.trim() || undefined : undefined,
      spend: idxSpend >= 0 ? cleanNum(cols[idxSpend]) : 0,
      spend_unit: idxSpendUnit >= 0 ? (cols[idxSpendUnit] || 'USD').trim() : 'USD',
      impressions: idxImpr >= 0 ? cleanNum(cols[idxImpr]) : 0,
      impression_unit:
        idxImprUnit >= 0 ? (cols[idxImprUnit] || 'IMPRESSIONS').trim() : 'IMPRESSIONS',
      conversions: idxConv >= 0 ? cleanNum(cols[idxConv]) : 0,
      revenue: idxRev >= 0 ? cleanNum(cols[idxRev]) : 0,
      geo: idxGeo >= 0 ? cols[idxGeo]?.trim() || undefined : undefined,
    });
  }
  return parsed;
}

export function parseCleanReferenceTotals(
  cleanFeedCsv: string
): Record<string, number> {
  const rows = parseRawFeedCsv(cleanFeedCsv);
  const totals: Record<string, number> = {};
  for (const r of rows) {
    const ch = r.channel.trim();
    if (!ch) continue;
    totals[ch] = (totals[ch] ?? 0) + r.spend;
  }
  return totals;
}

export function parseResponseCurvesCsv(csvText: string): ResponseCurvePoint[] {
  const rows = parseCsvLines(csvText);
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());

  const idxChannel = header.indexOf('channel');
  const idxMult = header.indexOf('spend_multiplier');
  const idxSpend = header.indexOf('spend');
  const idxRev = header.indexOf('incremental_revenue');
  const idxRoi = header.indexOf('roi');
  const idxMroi = header.indexOf('mroi');
  const idxSat = header.indexOf('saturation_pct');
  const idxCurr = header.indexOf('is_current_spend');

  const points: ResponseCurvePoint[] = [];
  for (let i = 1; i < rows.length; i++) {
    const c = rows[i];
    const ch = (c[idxChannel] || '').trim();
    if (!ch) continue;
    points.push({
      channel: ch,
      spendMultiplier: parseFloat(c[idxMult]) || 1,
      spend: parseFloat(c[idxSpend]) || 0,
      incrementalRevenue: parseFloat(c[idxRev]) || 0,
      roi: parseFloat(c[idxRoi]) || 0,
      mroi: parseFloat(c[idxMroi]) || 0,
      saturationPct: parseFloat(c[idxSat]) || 0,
      isCurrentSpend: (c[idxCurr] || '').trim().toLowerCase() === 'true',
    });
  }
  return points;
}

export function parseUploadedModelSummaryJson(jsonText: string): MeridianModelSummary {
  const raw = JSON.parse(jsonText);
  if (!raw || !Array.isArray(raw.channels) || raw.channels.length === 0) {
    throw new Error('Invalid meridian_model_summary_metrics.json: missing channels array.');
  }
  const totalRevenue = Number(raw.totalRevenue) || 1;
  const channels = raw.channels.map((ch: Record<string, unknown>) => {
    const incRev = Number(ch.incrementalRevenue) || 0;
    const roi = Number(ch.roi) || 0;
    const mroi = Number(ch.mroi) || 0;
    return {
      ...ch,
      channel: String(ch.channel ?? 'Channel'),
      displayName: String(ch.displayName ?? ch.channel ?? 'Channel'),
      sourcePartner: String(ch.sourcePartner ?? 'Partner_Export'),
      historicalSpend: Number(ch.historicalSpend) || 0,
      incrementalRevenue: incRev,
      ci90RevLow: Number(ch.ci90RevLow ?? incRev * 0.85),
      ci90RevHigh: Number(ch.ci90RevHigh ?? incRev * 1.15),
      roi,
      ci90RoiLow: Number(ch.ci90RoiLow ?? roi * 0.85),
      ci90RoiHigh: Number(ch.ci90RoiHigh ?? roi * 1.15),
      mroi,
      ci90MroiLow: Number(ch.ci90MroiLow ?? mroi * 0.82),
      ci90MroiHigh: Number(ch.ci90MroiHigh ?? mroi * 1.18),
      saturationPct: Number(ch.saturationPct ?? 50),
      contributionSharePct: Number(ch.contributionSharePct ?? 0),
      totalRevContributionPct: Number(
        ch.totalRevContributionPct ?? (incRev / totalRevenue) * 100
      ),
      adstockDecay: Number(ch.adstockDecay ?? 0.25),
      platformReportedRoas: Number(ch.platformReportedRoas ?? roi * 1.65),
      hillSlopeS: Number(ch.hillSlopeS ?? 1.5),
      hillHalfSatK: Number(ch.hillHalfSatK ?? (Number(ch.historicalSpend) || 1000000)),
      hillMaxBeta: Number(ch.hillMaxBeta ?? incRev * 2),
    };
  });

  const paidInc = Number(raw.paidIncrementalRevenue) || channels.reduce((s: number, c: { incrementalRevenue: number }) => s + c.incrementalRevenue, 0);
  const organic = Number(raw.organicBaselineRevenue) || Math.max(0, totalRevenue - paidInc);

  return {
    modelVersion: String(raw.modelVersion ?? 'Google Meridian MMM (Uploaded)'),
    clientName: String(raw.clientName ?? 'Uploaded Client'),
    agencyName: String(raw.agencyName ?? 'Spark Foundry'),
    modelingWindow: String(raw.modelingWindow ?? 'Custom Uploaded Window'),
    rSquared: Number(raw.rSquared ?? 0.89),
    mape: Number(raw.mape ?? 0.05),
    wMape: Number(raw.wMape ?? Number(raw.mape ?? 0.05) * 0.9),
    rHatMax: Number(raw.rHatMax ?? 1.02),
    totalRevenue,
    paidIncrementalRevenue: paidInc,
    organicBaselineRevenue: organic,
    baselinePctOfTotal: Number(raw.baselinePctOfTotal ?? (organic / totalRevenue) * 100),
    baselineDriverNote: String(
      raw.baselineDriverNote ??
        'Driven by organic brand demand, seasonality, and gqv_brand_index carryover.'
    ),
    totalMediaSpend: Number(raw.totalMediaSpend) || channels.reduce((s: number, c: { historicalSpend: number }) => s + c.historicalSpend, 0),
    blendedRoi: Number(raw.blendedRoi) || 0,
    channels,
  };
}

export function parseUploadedBudgetScenariosJson(jsonText: string): BudgetScenario[] {
  const raw = JSON.parse(jsonText);
  const scenarios = Array.isArray(raw) ? raw : raw.scenarios;
  if (!Array.isArray(scenarios)) {
    throw new Error('Invalid meridian_budget_scenarios.json: expected array or { scenarios }.');
  }
  return scenarios as BudgetScenario[];
}
