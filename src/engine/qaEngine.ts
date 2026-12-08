import { getCanonical104Weeks } from '../data/trackBDefaults';
import {
  AuditFinding,
  AuditSeverity,
  CANONICAL_CHANNELS,
  CanonicalChannel,
  ChannelVarianceStat,
  CleanFeedRow,
  FinanceTieOutRow,
  FuzzyAliasSuggestion,
  MulticollinearityPair,
  QAAuditReport,
  RawFeedRow,
} from '../types/meridian';
import { parseCleanReferenceTotals, parseCsvLines, parseRawFeedCsv } from './csvParsers';
import { sha256Sync } from './hash';

const CHANNEL_ALIAS_MAP: Record<string, CanonicalChannel> = {
  youtube: 'YouTube',
  yt_video: 'YouTube',
  'youtube ': 'YouTube',
  search_brand: 'Search_Brand',
  brand_search: 'Search_Brand',
  search_nonbrand: 'Search_NonBrand',
  google_search_nb: 'Search_NonBrand',
  nonbrand_search: 'Search_NonBrand',
  dv360_display: 'DV360_Display',
  'dv360 - display': 'DV360_Display',
  programmatic_display: 'DV360_Display',
  paid_social: 'Paid_Social',
  meta_social: 'Paid_Social',
  linear_tv: 'Linear_TV',
};

export const CHANNEL_PARTNER_MAP: Record<string, string> = {
  YouTube: 'Google_Ads_API',
  Search_Brand: 'Google_Ads_API',
  Search_NonBrand: 'Google_Ads_API',
  DV360_Display: 'DV360_BidManager_Report',
  Paid_Social: 'Meta_Ads_Export',
  Linear_TV: 'Agency_TV_PostLog_CSV',
};

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function isBillingRow(r: Pick<RawFeedRow, 'spend' | 'channel'>): boolean {
  const lower = r.channel.toLowerCase();
  return r.spend < 0 || lower.includes('billing') || lower.includes('adjustment');
}

function normalizeCustomKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function inferPartnerForChannel(ch: string, rowPartner?: string): string {
  if (rowPartner) return rowPartner;
  if (CHANNEL_PARTNER_MAP[ch]) return CHANNEL_PARTNER_MAP[ch];
  const lower = ch.toLowerCase();
  if (lower.includes('billing') || lower.includes('adjustment')) {
    return 'Billing_Adjustment_Feed';
  }
  if (lower.includes('meta') || lower.includes('facebook') || lower.includes('instagram') || lower.includes('social')) {
    return 'Meta_Ads_Export';
  }
  if (lower.includes('google') || lower.includes('search') || lower.includes('youtube') || lower.includes('sem')) {
    return 'Google_Ads_API';
  }
  if (lower.includes('tiktok')) return 'TikTok_Ads_API';
  if (lower.includes('dv360') || lower.includes('display') || lower.includes('programmatic')) {
    return 'DV360_BidManager_Report';
  }
  if (lower.includes('tv') || lower.includes('ctv')) return 'TV_CTV_Delivery_Log';
  if (lower.includes('retail') || lower.includes('amazon')) return 'Retail_Media_API';
  return 'Partner_Media_CSV';
}

export function inferSourcePartner(r: Pick<RawFeedRow, 'channel' | 'source_partner'>): string {
  if (r.source_partner) return r.source_partner;
  if (r.channel.toLowerCase().includes('billing')) return 'DV360_Billing_Adjustment';
  const { canonical } = resolveCanonicalChannel(r.channel);
  if (canonical) return CHANNEL_PARTNER_MAP[canonical] ?? inferPartnerForChannel(canonical);
  return inferPartnerForChannel(r.channel);
}

export function resolveCanonicalChannel(rawName: string): {
  canonical: CanonicalChannel | null;
  isDrifted: boolean;
} {
  if ((CANONICAL_CHANNELS as readonly string[]).includes(rawName)) {
    return { canonical: rawName as CanonicalChannel, isDrifted: false };
  }
  const normalized = rawName.trim().toLowerCase();
  const mapped =
    CHANNEL_ALIAS_MAP[rawName.toLowerCase()] ??
    CHANNEL_ALIAS_MAP[normalized] ??
    null;
  if (mapped) {
    return { canonical: mapped, isDrifted: true };
  }
  return { canonical: null, isDrifted: false };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function suggestFuzzyCanonicalChannel(
  rawName: string,
  candidates: readonly string[] = CANONICAL_CHANNELS
): {
  suggested: string;
  similarity: number;
} {
  const cleanRaw = rawName.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const rawTokens = new Set(cleanRaw.split(' ').filter(Boolean));
  let bestChannel = candidates[0] ?? 'YouTube';
  let bestScore = 0;

  for (const ch of candidates) {
    const cleanCanon = ch.toLowerCase().replace(/_/g, ' ');
    const canonTokens = new Set(cleanCanon.split(' ').filter(Boolean));
    const maxLen = Math.max(cleanRaw.length, cleanCanon.length, 1);
    const levSim = 1 - levenshtein(cleanRaw, cleanCanon) / maxLen;
    let overlap = 0;
    rawTokens.forEach((t) => {
      if (canonTokens.has(t)) overlap++;
    });
    const tokenSim = overlap / Math.max(rawTokens.size, canonTokens.size, 1);
    const combined = Math.max(levSim, 0.55 * levSim + 0.45 * tokenSim);
    if (combined > bestScore) {
      bestScore = combined;
      bestChannel = ch;
    }
  }
  return { suggested: bestChannel, similarity: bestScore };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mad(values: number[], med: number): number {
  if (values.length === 0) return 0;
  const devs = values.map((v) => Math.abs(v - med));
  return median(devs);
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  return denom > 0 ? num / denom : 0;
}

function getSeasonalEventLabel(weekStart: string): string | null {
  const d = new Date(`${weekStart}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  if (m === 11 && day >= 20 && day <= 27) return 'Black Friday Peak';
  if (m === 11 && day >= 28) return 'Cyber Week';
  if (m === 12 && day <= 4) return 'Cyber Week';
  if (m === 5 && day >= 19 && day <= 27) return 'Memorial Day Outdoor Launch';
  if (m === 7 && day >= 8 && day <= 17) return 'Mid-Summer Promo Peak';
  return null;
}

function formatDollarSigned(val: number): string {
  const rounded = Math.round(val);
  if (rounded < 0) return `-$${Math.abs(rounded).toLocaleString('en-US')}`;
  return `$${rounded.toLocaleString('en-US')}`;
}

function formatWeekSpanHint(weeks: string[]): string {
  const sorted = Array.from(new Set(weeks)).sort();
  if (sorted.length === 0) return '';
  if (sorted[0].startsWith('2026-10')) return 'Oct 2026 ';
  if (sorted[0].startsWith('2026-08')) return 'Aug 2026 ';
  return sorted.length === 1 ? `${sorted[0]} ` : `${sorted[0]}..${sorted[sorted.length - 1]} `;
}

function deriveDynamicWeeks(rawRows: RawFeedRow[]): {
  weeks: string[];
  anchorDay: number;
  anchorDayName: string;
  isTrackBWindow: boolean;
} {
  const trackBWeeks = getCanonical104Weeks();
  const validDates = rawRows
    .map((r) => ({ str: r.week_start, ms: Date.parse(`${r.week_start}T00:00:00Z`) }))
    .filter((d) => !Number.isNaN(d.ms));

  if (validDates.length === 0) {
    return {
      weeks: trackBWeeks,
      anchorDay: 1,
      anchorDayName: 'Monday (UTC)',
      isTrackBWindow: true,
    };
  }

  const dayCounts = [0, 0, 0, 0, 0, 0, 0];
  let minMs = Infinity;
  let maxMs = -Infinity;
  for (const d of validDates) {
    const dt = new Date(d.ms);
    dayCounts[dt.getUTCDay()]++;
    if (d.ms < minMs) minMs = d.ms;
    if (d.ms > maxMs) maxMs = d.ms;
  }

  let anchorDay = 1;
  let bestCount = -1;
  dayCounts.forEach((cnt, day) => {
    if (cnt > bestCount) {
      bestCount = cnt;
      anchorDay = day;
    }
  });

  const minStr = new Date(minMs).toISOString().slice(0, 10);
  const maxStr = new Date(maxMs).toISOString().slice(0, 10);
  const isTrackBWindow =
    minStr === '2025-01-06' && maxStr === '2026-12-28' && anchorDay === 1;

  if (isTrackBWindow) {
    return {
      weeks: trackBWeeks,
      anchorDay: 1,
      anchorDayName: 'Monday (UTC)',
      isTrackBWindow: true,
    };
  }

  // Align grid start to the anchorDay at or before minMs
  const minDt = new Date(minMs);
  const diffToAnchor = (minDt.getUTCDay() - anchorDay + 7) % 7;
  const gridStartMs = minMs - diffToAnchor * 7 * 24 * 60 * 60 * 1000;
  const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
  const weekDiff = Math.round((maxMs - gridStartMs) / oneWeekMs);
  const weeks: string[] = [];

  if (weekDiff >= 0 && weekDiff <= 260) {
    for (let i = 0; i <= weekDiff; i++) {
      const w = new Date(gridStartMs + i * oneWeekMs).toISOString().slice(0, 10);
      weeks.push(w);
    }
  } else {
    const uniq = Array.from(new Set(validDates.map((d) => d.str))).sort();
    weeks.push(...uniq);
  }

  return {
    weeks,
    anchorDay,
    anchorDayName: `${WEEKDAY_NAMES[anchorDay]} (UTC)`,
    isTrackBWindow: false,
  };
}

function buildChannelSchema(rawRows: RawFeedRow[]): {
  isTrackBSchema: boolean;
  activeChannels: string[];
  resolveRowChannel: (rawName: string) => { canonical: string | null; isDrifted: boolean };
  partnerByChannel: Record<string, string>;
} {
  const nonBilling = rawRows.filter((r) => !isBillingRow(r) && r.channel.trim().length > 0);
  let trackBMatches = 0;
  const customGrouped = new Map<string, Map<string, number>>();
  const partnerCounts = new Map<string, Map<string, number>>();

  for (const r of nonBilling) {
    if (resolveCanonicalChannel(r.channel).canonical) {
      trackBMatches++;
    }
    const key = normalizeCustomKey(r.channel);
    if (!key) continue;
    const rawMap = customGrouped.get(key) ?? new Map<string, number>();
    rawMap.set(r.channel, (rawMap.get(r.channel) ?? 0) + 1);
    customGrouped.set(key, rawMap);

    if (r.source_partner) {
      const pMap = partnerCounts.get(key) ?? new Map<string, number>();
      pMap.set(r.source_partner, (pMap.get(r.source_partner) ?? 0) + 1);
      partnerCounts.set(key, pMap);
    }
  }

  const isTrackBSchema =
    nonBilling.length === 0 || trackBMatches / nonBilling.length >= 0.7;

  if (isTrackBSchema) {
    return {
      isTrackBSchema: true,
      activeChannels: [...CANONICAL_CHANNELS],
      resolveRowChannel: (rawName: string) => resolveCanonicalChannel(rawName),
      partnerByChannel: { ...CHANNEL_PARTNER_MAP },
    };
  }

  // Dynamic custom schema: pick the cleanest / most frequent trimmed variant per normalized key
  const activeChannels: string[] = [];
  const customAliasMap = new Map<string, string>();
  const partnerByChannel: Record<string, string> = {};

  customGrouped.forEach((variantMap, normKey) => {
    const variants = Array.from(variantMap.entries()).sort((a, b) => {
      const aClean = a[0] === a[0].trim() && !a[0].includes(' - ') ? 1 : 0;
      const bClean = b[0] === b[0].trim() && !b[0].includes(' - ') ? 1 : 0;
      if (aClean !== bClean) return bClean - aClean;
      return b[1] - a[1];
    });
    const bestRaw = variants[0][0].trim().replace(/\s+-\s+/g, '_').replace(/\s+/g, '_');
    const canonicalName = bestRaw || normKey;
    activeChannels.push(canonicalName);
    for (const [rawVariant] of variants) {
      customAliasMap.set(rawVariant, canonicalName);
    }

    const pMap = partnerCounts.get(normKey);
    const topPartner = pMap
      ? Array.from(pMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0]
      : undefined;
    partnerByChannel[canonicalName] = inferPartnerForChannel(canonicalName, topPartner);
  });

  return {
    isTrackBSchema: false,
    activeChannels,
    resolveRowChannel: (rawName: string) => {
      if (activeChannels.includes(rawName)) {
        return { canonical: rawName, isDrifted: false };
      }
      const mapped = customAliasMap.get(rawName);
      if (mapped) {
        return { canonical: mapped, isDrifted: rawName !== mapped };
      }
      return { canonical: null, isDrifted: false };
    },
    partnerByChannel,
  };
}

const SEVERITY_ORDER: Record<AuditSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  verified: 3,
};

export function runDeterministicFeedQA(
  rawFeedCsv: string,
  selectedFixIds?: Set<string>,
  referenceCleanFeedCsv?: string
): QAAuditReport {
  const rawRows = parseRawFeedCsv(rawFeedCsv);
  const {
    weeks: canonicalWeeks,
    anchorDay,
    anchorDayName,
    isTrackBWindow,
  } = deriveDynamicWeeks(rawRows);
  const {
    isTrackBSchema,
    activeChannels,
    resolveRowChannel,
    partnerByChannel,
  } = buildChannelSchema(rawRows);

  const expectedWeeks = canonicalWeeks.length;
  const expectedChannels = Math.max(1, activeChannels.length);
  const canonicalTargetRows = expectedWeeks * activeChannels.length;

  const findings: AuditFinding[] = [];
  const rawTotalSpend = rawRows.reduce((acc, r) => acc + r.spend, 0);

  const getPartner = (r: Pick<RawFeedRow, 'channel' | 'source_partner'>): string => {
    if (r.source_partner) return r.source_partner;
    const { canonical } = resolveRowChannel(r.channel);
    if (canonical && partnerByChannel[canonical]) return partnerByChannel[canonical];
    return inferPartnerForChannel(r.channel);
  };

  // Build baseline samples per active channel
  const channelSpendSamples: Record<string, number[]> = {};
  const channelImprSamples: Record<string, number[]> = {};
  const channelConvSamples: Record<string, number[]> = {};
  for (const ch of activeChannels) {
    channelSpendSamples[ch] = [];
    channelImprSamples[ch] = [];
    channelConvSamples[ch] = [];
  }

  for (const r of rawRows) {
    const { canonical } = resolveRowChannel(r.channel);
    if (!canonical || !(canonical in channelSpendSamples)) continue;
    if (r.spend > 0 && r.spend_unit === 'USD') {
      channelSpendSamples[canonical].push(r.spend);
    }
    if (r.impressions > 0 && r.impression_unit === 'IMPRESSIONS') {
      channelImprSamples[canonical].push(r.impressions);
    }
    if (r.conversions > 0) {
      channelConvSamples[canonical].push(r.conversions);
    }
  }

  const medianSpend: Record<string, number> = {};
  const medianImpr: Record<string, number> = {};
  const medianConv: Record<string, number> = {};
  for (const ch of activeChannels) {
    medianSpend[ch] = median(channelSpendSamples[ch]);
    medianImpr[ch] = median(channelImprSamples[ch]);
    medianConv[ch] = median(channelConvSamples[ch]);
  }

  // 1a. Detect USD_MICROS unit mismatches
  const microsRows = rawRows.filter((r) => {
    const canon = resolveRowChannel(r.channel).canonical;
    if (r.spend_unit === 'USD_MICROS') return true;
    return Boolean(canon && r.spend > (medianSpend[canon] || 10000) * 1000);
  });
  if (microsRows.length > 0) {
    const ch =
      resolveRowChannel(microsRows[0].channel).canonical ??
      activeChannels[0] ??
      'YouTube';
    const spanHint = formatWeekSpanHint(microsRows.map((r) => r.week_start));
    findings.push({
      id: 'fix-unit-micros',
      severity: 'critical',
      category: 'unit_mismatch',
      title: 'Unit Mismatch: USD_MICROS Spend Inflation',
      sourcePartners: Array.from(new Set(microsRows.map(getPartner))),
      affectedChannel: ch,
      canonicalChannel: ch,
      affectedWeeks: microsRows.map((r) => r.week_start),
      rowIndices: microsRows.map((r) => r.rowIndex),
      observedValue: `${microsRows.length} ${spanHint}rows in USD_MICROS (avg $${(
        microsRows.reduce((s, r) => s + r.spend, 0) /
        microsRows.length /
        1e9
      ).toFixed(2)}B raw)`,
      expectedValue: `USD (~$${((medianSpend[ch] || 0) / 1000).toFixed(1)}k/wk)`,
      proposedFixLabel: 'Divide USD_MICROS spend by 1,000,000',
      fixActionDescription:
        'Convert micro-currency spend values back to standard USD and update spend_unit to USD.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'Critical · Unit Mismatch',
    });
  }

  // 1b. Detect IMPRESSIONS_K unit mismatches
  const imprKRows = rawRows.filter((r) => {
    const canon = resolveRowChannel(r.channel).canonical;
    if (r.impression_unit === 'IMPRESSIONS_K') return true;
    if (!canon) return false;
    const medI = medianImpr[canon];
    return medI > 0 && r.impressions > 0 && r.impressions < medI / 200;
  });
  if (imprKRows.length > 0) {
    const ch =
      resolveRowChannel(imprKRows[0].channel).canonical ??
      activeChannels[0] ??
      'DV360_Display';
    const spanHint = formatWeekSpanHint(imprKRows.map((r) => r.week_start));
    findings.push({
      id: 'fix-unit-impr-k',
      severity: 'critical',
      category: 'unit_mismatch',
      title: 'Unit Mismatch: IMPRESSIONS_K Scaling Drop',
      sourcePartners: Array.from(new Set(imprKRows.map(getPartner))),
      affectedChannel: ch,
      canonicalChannel: ch,
      affectedWeeks: imprKRows.map((r) => r.week_start),
      rowIndices: imprKRows.map((r) => r.rowIndex),
      observedValue: `${imprKRows.length} ${spanHint}rows in IMPRESSIONS_K (~${Math.round(
        imprKRows[0].impressions
      ).toLocaleString()} raw)`,
      expectedValue: `IMPRESSIONS (~${Math.round(medianImpr[ch] || 0).toLocaleString()}/wk)`,
      proposedFixLabel: 'Multiply IMPRESSIONS_K by 1,000',
      fixActionDescription:
        'Scale thousand-unit impression counts by 1,000 and normalize impression_unit to IMPRESSIONS.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'Critical · Unit Mismatch',
    });
  }

  // 3. Rolling 8-Week MAD + CPM Divergence Spend Anomaly Check
  const spendAnomalyRows: { row: RawFeedRow; factor: number }[] = [];
  const rowsByCanonForRolling = new Map<string, RawFeedRow[]>();
  for (const ch of activeChannels) rowsByCanonForRolling.set(ch, []);
  for (const r of rawRows) {
    const { canonical } = resolveRowChannel(r.channel);
    if (!canonical || r.spend_unit !== 'USD' || r.impression_unit !== 'IMPRESSIONS') continue;
    if (r.spend <= 0 || r.impressions <= 0) continue;
    rowsByCanonForRolling.get(canonical)?.push(r);
  }
  rowsByCanonForRolling.forEach((arr, canon) => {
    arr.sort((a, b) => a.week_start.localeCompare(b.week_start));
    const globalMedSpend = medianSpend[canon] || 0;
    const globalMedCpm =
      medianImpr[canon] > 0 ? (globalMedSpend / medianImpr[canon]) * 1000 : 0;

    for (let i = 0; i < arr.length; i++) {
      const r = arr[i];
      if (globalMedSpend > 0 && r.spend > globalMedSpend * 500) continue;
      const windowNeighbors: RawFeedRow[] = [];
      for (let j = Math.max(0, i - 4); j <= Math.min(arr.length - 1, i + 4); j++) {
        if (i !== j) windowNeighbors.push(arr[j]);
      }
      const neighborCpms = windowNeighbors.map(
        (n) => (n.spend / Math.max(1, n.impressions)) * 1000
      );
      const rollingMedCpm =
        neighborCpms.length >= 4 ? median(neighborCpms) : globalMedCpm;
      const cpmMad = Math.max(
        rollingMedCpm * 0.12,
        mad(neighborCpms, rollingMedCpm)
      );
      const rowCpm = (r.spend / Math.max(1, r.impressions)) * 1000;
      const zMad = cpmMad > 0 ? (rowCpm - rollingMedCpm) / (1.4826 * cpmMad) : 0;

      if (
        rollingMedCpm > 0 &&
        globalMedSpend > 0 &&
        r.spend >= globalMedSpend * 2.5 &&
        rowCpm >= rollingMedCpm * 2.5 &&
        zMad >= 4.5
      ) {
        const factor =
          rowCpm / rollingMedCpm >= 7.5 && rowCpm / rollingMedCpm <= 13
            ? 10
            : Math.round(rowCpm / rollingMedCpm);
        spendAnomalyRows.push({ row: r, factor: Math.max(2, factor) });
      }
    }
  });

  if (spendAnomalyRows.length > 0) {
    const first = spendAnomalyRows[0];
    const canon =
      resolveRowChannel(first.row.channel).canonical ?? activeChannels[0] ?? 'Search_NonBrand';
    const expectedSpend = Math.round(first.row.spend / first.factor);
    const normK = Math.round((medianSpend[canon] || expectedSpend) / 1000);
    findings.push({
      id: 'fix-spend-10x',
      severity: 'critical',
      category: 'spend_anomaly',
      title: `${first.factor}x Spend Decimal Anomaly (Rolling MAD CPM Divergence)`,
      sourcePartners: Array.from(
        new Set(spendAnomalyRows.map((x) => getPartner(x.row)))
      ),
      affectedChannel: canon,
      canonicalChannel: canon,
      affectedWeeks: spendAnomalyRows.map((x) => x.row.week_start),
      rowIndices: spendAnomalyRows.map((x) => x.row.rowIndex),
      observedValue: `$${first.row.spend.toLocaleString('en-US', {
        maximumFractionDigits: 0,
      })} on ${first.row.week_start} (${first.row.impressions.toLocaleString()} impr)`,
      expectedValue: `~$${expectedSpend.toLocaleString()} (~$${normK}k normal)`,
      proposedFixLabel: `Divide ${first.factor}x spend spike by ${first.factor} ($${Math.round(first.row.spend).toLocaleString()} → $${expectedSpend.toLocaleString()})`,
      fixActionDescription:
        'Correct rolling-MAD CPM-divergent spend outlier where impressions and conversions stayed flat.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'Critical · MAD Outlier',
    });
  }

  // Pixel / Conversion Outage Guard
  const pixelOutageRows: RawFeedRow[] = [];
  rowsByCanonForRolling.forEach((arr, canon) => {
    const medI = medianImpr[canon] || 0;
    const medC = medianConv[canon] || 0;
    for (const r of arr) {
      if (
        r.spend > 0 &&
        medI > 0 &&
        r.impressions >= medI * 0.3 &&
        medC >= 20 &&
        (r.conversions === 0 || r.conversions < medC * 0.15)
      ) {
        pixelOutageRows.push(r);
      }
    }
  });
  if (pixelOutageRows.length > 0) {
    findings.push({
      id: 'fix-pixel-outage',
      severity: 'high',
      category: 'tracking_integrity',
      title: 'Conversion / Pixel Tracking Outage Detected',
      sourcePartners: Array.from(new Set(pixelOutageRows.map(getPartner))),
      affectedChannel: Array.from(
        new Set(
          pixelOutageRows.map(
            (r) => resolveRowChannel(r.channel).canonical ?? r.channel
          )
        )
      ).join(', '),
      affectedWeeks: pixelOutageRows.map((r) => r.week_start),
      rowIndices: pixelOutageRows.map((r) => r.rowIndex),
      observedValue: `${pixelOutageRows.length} rows with normal impressions but near-zero conversions`,
      expectedValue: 'Conversions within 15%–350% of rolling channel baseline',
      proposedFixLabel: 'Impute broken conversion rows via adjacent week CVR',
      fixActionDescription:
        'Restore missing conversion telemetry using adjacent week conversion rates while preserving spend.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'High · Pixel Outage',
    });
  }

  // 5a. Detect Duplicate Rows
  const seenKeys = new Map<string, RawFeedRow[]>();
  for (const r of rawRows) {
    if (isBillingRow(r)) continue;
    const { canonical } = resolveRowChannel(r.channel);
    if (!canonical) continue;
    const key = `${r.week_start}::${canonical}${r.geo ? `::${r.geo}` : ''}`;
    const arr = seenKeys.get(key) ?? [];
    arr.push(r);
    seenKeys.set(key, arr);
  }
  const duplicateGroups: RawFeedRow[][] = [];
  seenKeys.forEach((arr) => {
    if (arr.length > 1) duplicateGroups.push(arr);
  });
  if (duplicateGroups.length > 0) {
    const dupRow = duplicateGroups[0][1];
    const canon = resolveRowChannel(dupRow.channel).canonical ?? dupRow.channel;
    findings.push({
      id: 'fix-duplicate-row',
      severity: 'high',
      category: 'duplicate_billing',
      title: 'Duplicate Weekly Media Record',
      sourcePartners: Array.from(
        new Set(duplicateGroups.flatMap((g) => g.map(getPartner)))
      ),
      affectedChannel: canon,
      canonicalChannel: canon,
      affectedWeeks: duplicateGroups.map((g) => g[0].week_start),
      rowIndices: duplicateGroups.flatMap((g) => g.slice(1).map((r) => r.rowIndex)),
      observedValue: `${duplicateGroups.length} duplicate row${duplicateGroups.length > 1 ? 's' : ''} on ${dupRow.week_start} ($${dupRow.spend.toLocaleString()})`,
      expectedValue: '1 unique row per (week_start, channel)',
      proposedFixLabel:
        duplicateGroups.length === 1
          ? `Deduplicate ${canon} ${dupRow.week_start} record`
          : `Deduplicate ${duplicateGroups.length} duplicate records`,
      fixActionDescription:
        'Drop redundant duplicate row so weekly spend and impressions are not double-counted.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'High · Duplicate Row',
    });
  }

  // 5b. Detect Negative Spend / Billing Adjustments
  const billingRows = rawRows.filter((r) => isBillingRow(r));
  if (billingRows.length > 0) {
    const br = billingRows[0];
    findings.push({
      id: 'fix-billing-adjustment',
      severity: 'high',
      category: 'duplicate_billing',
      title: 'Non-Canonical Billing Adjustment Credit',
      sourcePartners: Array.from(new Set(billingRows.map(getPartner))),
      affectedChannel: br.channel,
      affectedWeeks: billingRows.map((r) => r.week_start),
      rowIndices: billingRows.map((r) => r.rowIndex),
      observedValue: `${br.channel} (${formatDollarSigned(br.spend)}) on ${br.week_start}`,
      expectedValue: '0 non-media billing credit rows in MMM input',
      proposedFixLabel: `Remove ${br.channel} (${formatDollarSigned(br.spend)})`,
      fixActionDescription:
        'Exclude negative finance credit memo from media exposure inputs prior to Hill adstock calibration.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'High · Billing Credit',
    });
  }

  // Fuzzy Alias Scoring for any unknown channels
  const unknownCounts = new Map<string, number>();
  for (const r of rawRows) {
    if (isBillingRow(r)) continue;
    const { canonical } = resolveRowChannel(r.channel);
    if (!canonical) {
      unknownCounts.set(r.channel, (unknownCounts.get(r.channel) ?? 0) + 1);
    }
  }
  const fuzzyAliasSuggestions: FuzzyAliasSuggestion[] = [];
  unknownCounts.forEach((rowCount, rawName) => {
    const { suggested, similarity } = suggestFuzzyCanonicalChannel(
      rawName,
      activeChannels
    );
    if (similarity >= 0.45) {
      fuzzyAliasSuggestions.push({
        rawName,
        suggestedCanonical: suggested,
        similarity,
        rowCount,
      });
    }
  });
  if (fuzzyAliasSuggestions.length > 0) {
    findings.push({
      id: 'fix-fuzzy-aliases',
      severity: 'medium',
      category: 'channel_drift',
      title: 'Unknown Channel Aliases Matched via Fuzzy Scoring',
      sourcePartners: Array.from(
        new Set(
          fuzzyAliasSuggestions.map(
            (s) => partnerByChannel[s.suggestedCanonical] ?? 'Partner_Media_CSV'
          )
        )
      ),
      affectedChannel: fuzzyAliasSuggestions.map((s) => s.rawName).join(', '),
      affectedWeeks: [],
      rowIndices: [],
      observedValue: fuzzyAliasSuggestions
        .map(
          (s) =>
            `"${s.rawName}" → ${s.suggestedCanonical} (${Math.round(
              s.similarity * 100
            )}% match)`
        )
        .join('; '),
      expectedValue: `Canonical ${activeChannels.length}-channel schema`,
      proposedFixLabel: 'Apply fuzzy-matched canonical channel mappings',
      fixActionDescription:
        'Normalize unrecognized platform strings using Levenshtein + token similarity matches.',
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'Medium · Fuzzy Alias',
    });
  }

  // 4. Detect Missing Periods against canonical grid
  const missingByChannel: { channel: string; weeks: string[] }[] = [];
  for (const ch of activeChannels) {
    const missingWeeks: string[] = [];
    for (const w of canonicalWeeks) {
      if (!seenKeys.has(`${w}::${ch}`)) {
        missingWeeks.push(w);
      }
    }
    if (missingWeeks.length > 0) {
      missingByChannel.push({ channel: ch, weeks: missingWeeks });
    }
  }
  if (missingByChannel.length > 0) {
    const totalMissing = missingByChannel.reduce((s, m) => s + m.weeks.length, 0);
    const summaryStr = missingByChannel
      .map((m) =>
        m.weeks.length <= 4
          ? `${m.channel} (${m.weeks.join(', ')})`
          : `${m.channel} (${m.weeks.length} weeks)`
      )
      .join('; ');
    findings.push({
      id: 'fix-missing-periods',
      severity: 'high',
      category: 'missing_period',
      title: 'Missing Canonical Weekly Periods',
      sourcePartners: Array.from(
        new Set(
          missingByChannel.map(
            (m) => partnerByChannel[m.channel] ?? 'Partner_Media_CSV'
          )
        )
      ),
      affectedChannel: missingByChannel.map((m) => m.channel).join(', '),
      affectedWeeks: missingByChannel.flatMap((m) => m.weeks),
      rowIndices: [],
      observedValue: `${totalMissing} missing cells: ${summaryStr}`,
      expectedValue: `Complete ${expectedWeeks} × ${activeChannels.length} = ${canonicalTargetRows} week-channel matrix`,
      proposedFixLabel: `Impute ${totalMissing} missing week${totalMissing === 1 ? '' : 's'} via adjacent linear interpolation`,
      fixActionDescription: `Interpolate missing rows (${summaryStr}) from adjacent weekly observations.`,
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'High · Missing Periods',
    });
  }

  // 2. Detect Channel Name Drift
  const driftedRows = rawRows.filter(
    (r) => !isBillingRow(r) && resolveRowChannel(r.channel).isDrifted
  );
  if (driftedRows.length > 0) {
    const uniqueDriftedNames = Array.from(
      new Set(driftedRows.map((r) => r.channel))
    );
    const displayAliases = uniqueDriftedNames
      .map((n) => (n.endsWith(' ') ? `"${n}" (trailing space)` : n))
      .join(', ');
    findings.push({
      id: 'fix-channel-drift',
      severity: 'medium',
      category: 'channel_drift',
      title: 'Channel Naming Drift Across Ad Platforms',
      sourcePartners: Array.from(new Set(driftedRows.map(getPartner))),
      affectedChannel: uniqueDriftedNames.join(', '),
      affectedWeeks: Array.from(new Set(driftedRows.map((r) => r.week_start))),
      rowIndices: driftedRows.map((r) => r.rowIndex),
      observedValue: `${driftedRows.length} rows using ${displayAliases}`,
      expectedValue: `Canonical ${activeChannels.length}-channel enum (${activeChannels.join(', ')})`,
      proposedFixLabel: `Standardize all ${uniqueDriftedNames.length} drifted channel alias${uniqueDriftedNames.length === 1 ? '' : 'es'}`,
      fixActionDescription: `Map ${uniqueDriftedNames.join(', ')} to canonical channel names.`,
      autoFixable: true,
      defaultChecked: true,
      statusBadge: 'Medium · Schema Drift',
    });
  }

  // Calendar Cadence & Incomplete Trailing Week Check
  let misalignedDates = 0;
  const weekTotals = new Map<string, number>();
  for (const r of rawRows) {
    if (r.spend_unit !== 'USD' || r.spend <= 0 || isBillingRow(r)) continue;
    const { canonical } = resolveRowChannel(r.channel);
    if (!canonical) continue;
    const d = new Date(`${r.week_start}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.getUTCDay() !== anchorDay) {
      misalignedDates++;
    }
    const anomalyMatch = spendAnomalyRows.find((x) => x.row.rowIndex === r.rowIndex);
    const normalizedSpend = anomalyMatch ? r.spend / anomalyMatch.factor : r.spend;
    weekTotals.set(r.week_start, (weekTotals.get(r.week_start) ?? 0) + normalizedSpend);
  }
  const sortedWeekKeys = Array.from(weekTotals.keys()).sort();
  let trailingWeekDropPct: number | null = null;
  if (sortedWeekKeys.length >= 6) {
    const lastWeek = sortedWeekKeys[sortedWeekKeys.length - 1];
    const prior4 = sortedWeekKeys.slice(-5, -1);
    const priorMean =
      prior4.reduce((acc, w) => acc + (weekTotals.get(w) ?? 0), 0) / prior4.length;
    const lastVal = weekTotals.get(lastWeek) ?? 0;
    if (priorMean > 0) {
      trailingWeekDropPct = ((priorMean - lastVal) / priorMean) * 100;
      if (trailingWeekDropPct > 40) {
        findings.push({
          id: 'fix-trailing-week',
          severity: 'high',
          category: 'cadence_integrity',
          title: 'Incomplete Trailing Week Data Pull',
          sourcePartners: Array.from(new Set(Object.values(partnerByChannel))),
          affectedChannel: `All ${activeChannels.length} Canonical Channels`,
          affectedWeeks: [lastWeek],
          rowIndices: [],
          observedValue: `Final week ${lastWeek} spend dropped ${trailingWeekDropPct.toFixed(
            1
          )}% vs. prior 4-week average`,
          expectedValue: `Full 7-day ${WEEKDAY_NAMES[anchorDay]}-anchored media week`,
          proposedFixLabel: `Exclude incomplete trailing week (${lastWeek})`,
          fixActionDescription:
            'Prevent partial mid-week data pull from biasing adstock tail decay.',
          autoFixable: true,
          defaultChecked: true,
          statusBadge: 'High · Partial Week',
        });
      }
    }
  }
  if (misalignedDates > 0) {
    findings.push({
      id: 'cadence-misaligned-dates',
      severity: 'high',
      category: 'cadence_integrity',
      title: `Non-${WEEKDAY_NAMES[anchorDay]} Week Start Alignment Detected`,
      sourcePartners: Array.from(new Set(Object.values(partnerByChannel))),
      affectedChannel: 'Calendar Cadence',
      affectedWeeks: [],
      rowIndices: [],
      observedValue: `${misalignedDates} rows do not align to ${anchorDayName} cadence`,
      expectedValue: `Strict ${WEEKDAY_NAMES[anchorDay]}-start 7-day cadence`,
      proposedFixLabel: 'Align week_start dates in upstream pipeline',
      fixActionDescription:
        'Meridian geo-weekly aggregation requires consistent 7-day week boundaries.',
      autoFixable: false,
      defaultChecked: false,
      statusBadge: 'High · Cadence Drift',
    });
  }

  // 6. Dynamic Seasonal Retail & Proportional Surge Guard
  const allUniqueWeeks = Array.from(new Set(rawRows.map((r) => r.week_start))).sort();
  const verifiedSurgeWeeks: string[] = [];
  const surgeMetricsNotes: string[] = [];
  const surgeChannelThreshold = Math.max(2, Math.ceil(activeChannels.length * 0.6));

  for (const w of allUniqueWeeks) {
    const seasonalName = getSeasonalEventLabel(w);
    const weekRows = rawRows.filter((r) => r.week_start === w);
    if (weekRows.length === 0) continue;
    let proportionalCount = 0;
    let totalSpendLift = 0;
    let totalImprLift = 0;
    let totalConvLift = 0;
    for (const r of weekRows) {
      const canon = resolveRowChannel(r.channel).canonical;
      if (!canon || r.spend_unit !== 'USD' || r.impression_unit !== 'IMPRESSIONS')
        continue;
      if (!medianSpend[canon] || !medianImpr[canon] || !medianConv[canon]) continue;
      const sRatio = r.spend / medianSpend[canon];
      const iRatio = r.impressions / medianImpr[canon];
      const cRatio = r.conversions / medianConv[canon];
      if (
        sRatio >= 1.8 &&
        iRatio / sRatio >= 0.7 &&
        iRatio / sRatio <= 1.4 &&
        cRatio / sRatio >= 0.7 &&
        cRatio / sRatio <= 1.4
      ) {
        proportionalCount++;
        totalSpendLift += sRatio;
        totalImprLift += iRatio;
        totalConvLift += cRatio;
      }
    }
    if (proportionalCount >= surgeChannelThreshold) {
      verifiedSurgeWeeks.push(w);
      const avgS = (totalSpendLift / proportionalCount).toFixed(2);
      const avgI = (totalImprLift / proportionalCount).toFixed(2);
      const avgC = (totalConvLift / proportionalCount).toFixed(2);
      surgeMetricsNotes.push(
        `${w}${seasonalName ? ` (${seasonalName})` : ''}: Spend ${avgS}x, Impr ${avgI}x, Conv ${avgC}x`
      );
    }
  }
  if (verifiedSurgeWeeks.length > 0) {
    findings.push({
      id: 'guard-seasonal-surge',
      severity: 'verified',
      category: 'seasonal_guard',
      title: 'Seasonal Demand Surge Verified (Dynamic False-Positive Guard)',
      sourcePartners: Array.from(new Set(Object.values(partnerByChannel))),
      affectedChannel: `All ${activeChannels.length} Canonical Channels`,
      affectedWeeks: verifiedSurgeWeeks,
      rowIndices: [],
      observedValue: surgeMetricsNotes.join(' · '),
      expectedValue: 'Proportional spend, impression, & conversion scaling (CPM/CPA stable)',
      proposedFixLabel: 'Preserve genuine seasonal signal (No repair needed)',
      fixActionDescription:
        'Dynamic promo calendar + CPM/CPA proportionality guard verified genuine surge; protected from outlier clipping.',
      autoFixable: false,
      defaultChecked: true,
      statusBadge: 'Verified Seasonal Peak — Not an Anomaly',
    });
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  // Apply selected auto-fixes deterministically to produce cleanRows
  const activeFixes =
    selectedFixIds ??
    new Set(findings.filter((f) => f.autoFixable && f.defaultChecked).map((f) => f.id));

  const fixMicros = activeFixes.has('fix-unit-micros');
  const fixImprK = activeFixes.has('fix-unit-impr-k');
  const fixSpend10x = activeFixes.has('fix-spend-10x');
  const fixDup = activeFixes.has('fix-duplicate-row');
  const fixBilling = activeFixes.has('fix-billing-adjustment');
  const fixMissing = activeFixes.has('fix-missing-periods');
  const fixDrift = activeFixes.has('fix-channel-drift');
  const fixPixel = activeFixes.has('fix-pixel-outage');
  const fixTrailing = activeFixes.has('fix-trailing-week');
  const fixFuzzy = activeFixes.has('fix-fuzzy-aliases');

  const dupRowSet = new Set(
    duplicateGroups.flatMap((g) => g.slice(1).map((r) => r.rowIndex))
  );
  const billingRowSet = new Set(billingRows.map((r) => r.rowIndex));
  const microsRowSet = new Set(microsRows.map((r) => r.rowIndex));
  const imprKRowSet = new Set(imprKRows.map((r) => r.rowIndex));
  const anomalyRowMap = new Map(
    spendAnomalyRows.map((x) => [x.row.rowIndex, x.factor])
  );
  const pixelOutageSet = new Set(pixelOutageRows.map((r) => r.rowIndex));
  const fuzzyMap = new Map(
    fuzzyAliasSuggestions.map((s) => [s.rawName, s.suggestedCanonical])
  );
  const trailingDropWeek =
    fixTrailing && trailingWeekDropPct !== null && trailingWeekDropPct > 40
      ? sortedWeekKeys[sortedWeekKeys.length - 1]
      : null;

  const cleanRows: CleanFeedRow[] = [];
  const rowLookup = new Map<string, CleanFeedRow>();

  for (const r of rawRows) {
    if (trailingDropWeek && r.week_start === trailingDropWeek) continue;
    if (fixBilling && billingRowSet.has(r.rowIndex)) continue;
    if (fixDup && dupRowSet.has(r.rowIndex)) continue;

    const { canonical, isDrifted } = resolveRowChannel(r.channel);
    const fuzzyCanon = fixFuzzy ? fuzzyMap.get(r.channel) ?? null : null;
    const resolvedCanon = canonical ?? fuzzyCanon;
    if (!resolvedCanon) continue;

    const channelOut = fixDrift || fuzzyCanon ? resolvedCanon : r.channel;
    let spend = r.spend;
    let impressions = r.impressions;
    let conversions = r.conversions;
    const repairedBy: string[] = [];

    if (isDrifted && fixDrift) repairedBy.push('Channel standardized');
    if (fuzzyCanon) repairedBy.push('Fuzzy alias mapped');
    if (fixMicros && microsRowSet.has(r.rowIndex)) {
      spend = Math.round((spend / 1_000_000) * 100) / 100;
      repairedBy.push('Micros ÷ 1M');
    }
    if (fixImprK && imprKRowSet.has(r.rowIndex)) {
      impressions = Math.round(impressions * 1000);
      repairedBy.push('Impressions × 1,000');
    }
    const factor = anomalyRowMap.get(r.rowIndex);
    if (fixSpend10x && factor) {
      spend = Math.round((spend / factor) * 100) / 100;
      repairedBy.push(`${factor}x anomaly ÷ ${factor}`);
    }
    if (fixPixel && pixelOutageSet.has(r.rowIndex)) {
      const medC = medianConv[resolvedCanon] || 1;
      const medS = medianSpend[resolvedCanon] || 1;
      conversions = Math.max(1, Math.round((spend / medS) * medC));
      repairedBy.push('Pixel CVR imputed');
    }

    const cleanRow: CleanFeedRow = {
      week_start: r.week_start,
      channel: channelOut,
      spend,
      impressions,
      conversions,
      revenue: r.revenue,
      repairedBy: repairedBy.length > 0 ? repairedBy : undefined,
    };
    cleanRows.push(cleanRow);
    rowLookup.set(`${r.week_start}::${resolvedCanon}`, cleanRow);
  }

  // Impute missing weeks via adjacent linear interpolation if fixMissing is enabled
  if (fixMissing) {
    for (const item of missingByChannel) {
      for (const missWeek of item.weeks) {
        const wIdx = canonicalWeeks.indexOf(missWeek);
        let prevRow: CleanFeedRow | undefined;
        let nextRow: CleanFeedRow | undefined;
        for (let p = wIdx - 1; p >= 0; p--) {
          const found = rowLookup.get(`${canonicalWeeks[p]}::${item.channel}`);
          if (found) {
            prevRow = found;
            break;
          }
        }
        for (let n = wIdx + 1; n < canonicalWeeks.length; n++) {
          const found = rowLookup.get(`${canonicalWeeks[n]}::${item.channel}`);
          if (found) {
            nextRow = found;
            break;
          }
        }
        const s =
          prevRow && nextRow
            ? (prevRow.spend + nextRow.spend) / 2
            : prevRow?.spend ?? nextRow?.spend ?? medianSpend[item.channel] ?? 0;
        const imp =
          prevRow && nextRow
            ? (prevRow.impressions + nextRow.impressions) / 2
            : prevRow?.impressions ?? nextRow?.impressions ?? medianImpr[item.channel] ?? 0;
        const conv =
          prevRow && nextRow
            ? (prevRow.conversions + nextRow.conversions) / 2
            : prevRow?.conversions ?? nextRow?.conversions ?? medianConv[item.channel] ?? 0;
        const rev =
          prevRow && nextRow
            ? (prevRow.revenue + nextRow.revenue) / 2
            : prevRow?.revenue ?? nextRow?.revenue ?? s * 2.2;

        const imputedRow: CleanFeedRow = {
          week_start: missWeek,
          channel: item.channel,
          spend: Math.round(s * 100) / 100,
          impressions: Math.round(imp),
          conversions: Math.round(conv),
          revenue: Math.round(rev * 100) / 100,
          imputed: true,
          repairedBy: ['Interpolated missing week'],
        };
        cleanRows.push(imputedRow);
        rowLookup.set(`${missWeek}::${item.channel}`, imputedRow);
      }
    }
  }

  cleanRows.sort((a, b) =>
    a.channel === b.channel
      ? a.week_start.localeCompare(b.week_start)
      : a.channel.localeCompare(b.channel)
  );

  const cleanTotalSpend = cleanRows.reduce((acc, r) => acc + r.spend, 0);

  // Econometric Readiness: NxN Multicollinearity & Variance / Sparsity Stats
  const weeklyVectors: Record<string, number[]> = {};
  for (const ch of activeChannels) {
    weeklyVectors[ch] = [];
    for (const w of canonicalWeeks) {
      weeklyVectors[ch].push(rowLookup.get(`${w}::${ch}`)?.spend ?? 0);
    }
  }

  const multicollinearityPairs: MulticollinearityPair[] = [];
  let maxPairwiseR = 0;
  for (let i = 0; i < activeChannels.length; i++) {
    for (let j = i + 1; j < activeChannels.length; j++) {
      const chA = activeChannels[i];
      const chB = activeChannels[j];
      const r = pearsonCorrelation(weeklyVectors[chA], weeklyVectors[chB]);
      if (Math.abs(r) > Math.abs(maxPairwiseR)) maxPairwiseR = r;
      multicollinearityPairs.push({
        channelA: chA,
        channelB: chB,
        pearsonR: r,
        flagged: Math.abs(r) > 0.85,
      });
    }
  }
  const flaggedCollinearPairs = multicollinearityPairs.filter((p) => p.flagged);
  if (flaggedCollinearPairs.length > 0) {
    findings.push({
      id: 'econ-collinearity',
      severity: 'medium',
      category: 'econometric_readiness',
      title: 'High Channel Spend Multicollinearity (r > 0.85)',
      sourcePartners: Array.from(
        new Set(
          flaggedCollinearPairs.flatMap((p) => [
            partnerByChannel[p.channelA] ?? 'Partner_Media_CSV',
            partnerByChannel[p.channelB] ?? 'Partner_Media_CSV',
          ])
        )
      ),
      affectedChannel: flaggedCollinearPairs
        .map((p) => `${p.channelA} ↔ ${p.channelB}`)
        .join(', '),
      affectedWeeks: [],
      rowIndices: [],
      observedValue: flaggedCollinearPairs
        .map((p) => `${p.channelA}/${p.channelB}: r = ${p.pearsonR.toFixed(2)}`)
        .join('; '),
      expectedValue: 'Pairwise spend correlation |r| ≤ 0.85 for tight 90% CIs',
      proposedFixLabel: 'Informational: Expect wider 90% credible intervals on collinear pair',
      fixActionDescription:
        'Meridian hierarchical priors remain valid, though collinear channels share posterior attribution.',
      autoFixable: false,
      defaultChecked: true,
      statusBadge: 'Medium · Collinearity',
    });
  }

  const minRequiredActiveWeeks = isTrackBSchema
    ? 26
    : Math.min(26, Math.max(4, Math.floor(expectedWeeks * 0.5)));

  const channelVarianceStats: ChannelVarianceStat[] = activeChannels.map(
    (ch) => {
      const vec = weeklyVectors[ch] ?? [];
      const activeWeeks = vec.filter((v) => v > 0).length;
      const mean = vec.reduce((a, b) => a + b, 0) / Math.max(1, vec.length);
      const variance =
        vec.reduce((a, b) => a + Math.pow(b - mean, 2), 0) /
        Math.max(1, vec.length);
      const spendCv = mean > 0 ? Math.sqrt(variance) / mean : 0;
      const sufficient = activeWeeks >= minRequiredActiveWeeks && spendCv >= 0.08;
      return { channel: ch, activeWeeks, spendCv, sufficient };
    }
  );
  const lowVarChannels = channelVarianceStats.filter((s) => !s.sufficient);
  if (lowVarChannels.length > 0) {
    findings.push({
      id: 'econ-variance',
      severity: 'high',
      category: 'econometric_readiness',
      title: 'Insufficient Weekly Spend Variance / Sparsity',
      sourcePartners: Array.from(
        new Set(lowVarChannels.map((c) => partnerByChannel[c.channel] ?? 'Partner_Media_CSV'))
      ),
      affectedChannel: lowVarChannels.map((c) => c.channel).join(', '),
      affectedWeeks: [],
      rowIndices: [],
      observedValue: lowVarChannels
        .map((c) => `${c.channel}: ${c.activeWeeks}w active, CV=${c.spendCv.toFixed(2)}`)
        .join('; '),
      expectedValue: `≥ ${minRequiredActiveWeeks} active weeks and spend CV ≥ 0.08`,
      proposedFixLabel: 'Flag sparse channel for pooled Meridian prior',
      fixActionDescription:
        'Flat or sparse spend prevents stable Hill half-saturation (K) identification.',
      autoFixable: false,
      defaultChecked: false,
      statusBadge: 'High · Low Variance',
    });
  }

  // Geo-level completeness check
  const detectedGeos = Array.from(
    new Set(rawRows.map((r) => r.geo).filter((g): g is string => Boolean(g)))
  );
  let geoCoverage: { detectedGeos: string[]; missingGeoCells: number } | null = null;
  if (detectedGeos.length > 0) {
    const geoSet = new Set<string>();
    for (const r of rawRows) {
      const { canonical } = resolveRowChannel(r.channel);
      if (canonical && r.geo) {
        geoSet.add(`${r.geo}::${r.week_start}::${canonical}`);
      }
    }
    const expectedGeoCells = detectedGeos.length * canonicalTargetRows;
    const missingGeoCells = Math.max(0, expectedGeoCells - geoSet.size);
    geoCoverage = { detectedGeos, missingGeoCells };
    if (missingGeoCells > 0) {
      findings.push({
        id: 'geo-completeness',
        severity: 'high',
        category: 'econometric_readiness',
        title: 'Incomplete Geo × Week × Channel Coverage',
        sourcePartners: Array.from(new Set(Object.values(partnerByChannel))),
        affectedChannel: `${detectedGeos.length} Geos`,
        affectedWeeks: [],
        rowIndices: [],
        observedValue: `${missingGeoCells} missing geo-week-channel cells across ${detectedGeos.join(', ')}`,
        expectedValue: `${expectedGeoCells} complete geo-level observations`,
        proposedFixLabel: 'Backfill missing geo DMA rows before geo-MMM run',
        fixActionDescription:
          'Geo-hierarchical Meridian models require balanced panel coverage across markets.',
        autoFixable: false,
        defaultChecked: false,
        statusBadge: 'High · Geo Gap',
      });
    }
  }

  // Finance Ledger Tie-Out (±0.5% tolerance against compatible reference clean feed)
  const repairedChannelTotals: Record<string, number> = {};
  for (const ch of activeChannels) repairedChannelTotals[ch] = 0;
  for (const r of cleanRows) {
    if (r.channel in repairedChannelTotals) {
      repairedChannelTotals[r.channel] += r.spend;
    }
  }

  let refTotals: Record<string, number> = {};
  if (referenceCleanFeedCsv) {
    const parsedRef = parseCleanReferenceTotals(referenceCleanFeedCsv);
    const refLines = parseCsvLines(referenceCleanFeedCsv);
    const refHeader = refLines[0]?.map((h) => h.trim().toLowerCase()) ?? [];
    const refWeekIdx = refHeader.findIndex((h) => h.includes('week') || h === 'date');
    const refWeeks = new Set(
      refWeekIdx >= 0 ? refLines.slice(1).map((c) => c[refWeekIdx]?.trim().slice(0, 10)) : []
    );
    const channelOverlap = activeChannels.filter((ch) => ch in parsedRef).length;
    const weekOverlap = canonicalWeeks.some((w) => refWeeks.has(w));
    const compatibleReference =
      channelOverlap >= Math.ceil(activeChannels.length * 0.5) &&
      (weekOverlap || isTrackBWindow);

    if (compatibleReference) {
      refTotals = parsedRef;
    }
  }

  const financeTieOut: FinanceTieOutRow[] = activeChannels.map((ch) => {
    const repaired = repairedChannelTotals[ch] ?? 0;
    const ref = refTotals[ch] ?? repaired;
    const deltaPct = ref > 0 ? ((repaired - ref) / ref) * 100 : 0;
    return {
      channel: ch,
      repairedSpend: repaired,
      referenceSpend: ref,
      deltaPct,
      withinTolerance: Math.abs(deltaPct) <= 0.5,
    };
  });
  const tieOutBreaches = financeTieOut.filter((t) => !t.withinTolerance);
  if (tieOutBreaches.length > 0) {
    findings.push({
      id: 'finance-tie-out',
      severity: 'high',
      category: 'finance_reconciliation',
      title: 'Finance Ledger Reconciliation Variance (> ±0.5%)',
      sourcePartners: Array.from(
        new Set(tieOutBreaches.map((b) => partnerByChannel[b.channel] ?? 'Partner_Media_CSV'))
      ),
      affectedChannel: tieOutBreaches.map((b) => b.channel).join(', '),
      affectedWeeks: [],
      rowIndices: [],
      observedValue: tieOutBreaches
        .map((b) => `${b.channel}: ${b.deltaPct >= 0 ? '+' : ''}${b.deltaPct.toFixed(2)}%`)
        .join('; '),
      expectedValue: 'Within ±0.50% of approved clean reference ledger',
      proposedFixLabel: 'Enable all spend/unit auto-repairs to reconcile ledger',
      fixActionDescription:
        'Repaired channel spend diverges from reference media billing totals beyond tolerance.',
      autoFixable: false,
      defaultChecked: false,
      statusBadge: 'High · Ledger Variance',
    });
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  // Calculate deterministic schema compliance %
  let validCells = 0;
  const activeChannelSet = new Set(activeChannels);
  for (const ch of activeChannels) {
    for (const w of canonicalWeeks) {
      const row = rowLookup.get(`${w}::${ch}`);
      if (!row) continue;
      const isCanonical = activeChannelSet.has(row.channel);
      const isReasonableSpend =
        row.spend > 0 && row.spend < (medianSpend[ch] || 50000) * 8;
      const isReasonableImpr =
        (medianImpr[ch] || 0) === 0 || row.impressions >= medianImpr[ch] / 20;
      if (isCanonical && isReasonableSpend && isReasonableImpr) {
        validCells++;
      }
    }
  }
  const extraPenalty =
    (!fixDup ? duplicateGroups.length : 0) + (!fixBilling ? billingRows.length : 0);
  const schemaCompliancePct =
    canonicalTargetRows > 0
      ? Math.max(0, Math.min(100, ((validCells - extraPenalty) / canonicalTargetRows) * 100))
      : 0;

  const canLockFeed =
    canonicalTargetRows > 0 &&
    schemaCompliancePct >= 99.99 &&
    tieOutBreaches.length === 0 &&
    misalignedDates === 0 &&
    lowVarChannels.length === 0;

  let lockBlockerReason: string | null = null;
  if (canonicalTargetRows === 0) {
    lockBlockerReason = 'No valid weekly media rows detected in uploaded CSV.';
  } else if (schemaCompliancePct < 99.99) {
    lockBlockerReason = `Schema compliance is ${schemaCompliancePct.toFixed(
      1
    )}% (100.0% required). Enable all critical/high/medium auto-fixes to unlock Tab 2.`;
  } else if (tieOutBreaches.length > 0) {
    lockBlockerReason = `Finance ledger variance exceeds ±0.5% on ${tieOutBreaches
      .map((b) => b.channel)
      .join(', ')}.`;
  } else if (misalignedDates > 0) {
    lockBlockerReason = `${misalignedDates} rows fail ${anchorDayName} cadence alignment.`;
  } else if (lowVarChannels.length > 0) {
    lockBlockerReason = `Insufficient spend variance on ${lowVarChannels
      .map((c) => c.channel)
      .join(', ')}.`;
  }

  const cleanCsvText = cleanRowsToCsv(cleanRows);
  const provenanceManifest = {
    rawSha256: sha256Sync(rawFeedCsv),
    cleanSha256: sha256Sync(cleanCsvText),
    activeFixIds: Array.from(activeFixes).sort(),
    schemaCompliancePct: Number(schemaCompliancePct.toFixed(2)),
    cleanRowCount: cleanRows.length,
    generatedAt: new Date().toISOString(),
  };

  return {
    totalRawRows: rawRows.length,
    canonicalTargetRows,
    expectedWeeks,
    expectedChannels,
    findings,
    rawTotalSpend,
    cleanTotalSpend,
    cleanRowCount: cleanRows.length,
    schemaCompliancePct,
    canLockFeed,
    lockBlockerReason,
    cleanRows,
    multicollinearityPairs,
    maxPairwiseR,
    channelVarianceStats,
    fuzzyAliasSuggestions,
    financeTieOut,
    geoCoverage,
    cadenceSummary: {
      anchorWeekday: anchorDayName,
      misalignedDates,
      trailingWeekDropPct,
    },
    provenanceManifest,
  };
}

export function cleanRowsToCsv(cleanRows: CleanFeedRow[]): string {
  const header =
    'week_start,channel,spend,spend_unit,impressions,impression_unit,conversions,revenue';
  const lines = cleanRows.map(
    (r) =>
      `${r.week_start},${r.channel},${r.spend.toFixed(2)},USD,${r.impressions},IMPRESSIONS,${r.conversions},${r.revenue.toFixed(2)}`
  );
  return [header, ...lines].join('\n');
}
