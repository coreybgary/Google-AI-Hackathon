export const CANONICAL_CHANNELS = [
  'YouTube',
  'Search_Brand',
  'Search_NonBrand',
  'DV360_Display',
  'Paid_Social',
  'Linear_TV',
] as const;

export type CanonicalChannel = (typeof CANONICAL_CHANNELS)[number];

export type KnownSourcePartner =
  | 'Google_Ads_API'
  | 'DV360_BidManager_Report'
  | 'Meta_Ads_Export'
  | 'Agency_TV_PostLog_CSV'
  | 'DV360_Billing_Adjustment';

export interface RawFeedRow {
  rowIndex: number;
  week_start: string;
  channel: string;
  source_partner?: string;
  spend: number;
  spend_unit: string;
  impressions: number;
  impression_unit: string;
  conversions: number;
  revenue: number;
  geo?: string;
}

export interface CleanFeedRow {
  week_start: string;
  channel: string;
  spend: number;
  impressions: number;
  conversions: number;
  revenue: number;
  imputed?: boolean;
  repairedBy?: string[];
}

export type AuditSeverity = 'critical' | 'high' | 'medium' | 'verified';

export type AuditCategory =
  | 'unit_mismatch'
  | 'channel_drift'
  | 'spend_anomaly'
  | 'missing_period'
  | 'duplicate_billing'
  | 'seasonal_guard'
  | 'cadence_integrity'
  | 'econometric_readiness'
  | 'tracking_integrity'
  | 'finance_reconciliation';

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  title: string;
  sourcePartners: string[];
  affectedChannel: string;
  canonicalChannel?: string;
  affectedWeeks: string[];
  rowIndices: number[];
  observedValue: string;
  expectedValue: string;
  proposedFixLabel: string;
  fixActionDescription: string;
  autoFixable: boolean;
  defaultChecked: boolean;
  statusBadge: string;
}

export interface MulticollinearityPair {
  channelA: string;
  channelB: string;
  pearsonR: number;
  flagged: boolean;
}

export interface ChannelVarianceStat {
  channel: string;
  activeWeeks: number;
  spendCv: number;
  sufficient: boolean;
}

export interface FuzzyAliasSuggestion {
  rawName: string;
  suggestedCanonical: string;
  similarity: number;
  rowCount: number;
}

export interface FinanceTieOutRow {
  channel: string;
  repairedSpend: number;
  referenceSpend: number;
  deltaPct: number;
  withinTolerance: boolean;
}

export interface QAProvenanceManifest {
  rawSha256: string;
  cleanSha256: string;
  activeFixIds: string[];
  schemaCompliancePct: number;
  cleanRowCount: number;
  generatedAt: string;
}

export interface QAAuditReport {
  totalRawRows: number;
  canonicalTargetRows: number;
  expectedWeeks: number;
  expectedChannels: number;
  findings: AuditFinding[];
  rawTotalSpend: number;
  cleanTotalSpend: number;
  cleanRowCount: number;
  schemaCompliancePct: number;
  canLockFeed: boolean;
  lockBlockerReason: string | null;
  cleanRows: CleanFeedRow[];
  multicollinearityPairs: MulticollinearityPair[];
  maxPairwiseR: number;
  channelVarianceStats: ChannelVarianceStat[];
  fuzzyAliasSuggestions: FuzzyAliasSuggestion[];
  financeTieOut: FinanceTieOutRow[];
  geoCoverage: { detectedGeos: string[]; missingGeoCells: number } | null;
  cadenceSummary: {
    anchorWeekday: string;
    misalignedDates: number;
    trailingWeekDropPct: number | null;
  };
  provenanceManifest: QAProvenanceManifest;
}

export interface ChannelSummaryMetric {
  channel: string;
  displayName: string;
  sourcePartner: string;
  historicalSpend: number;
  incrementalRevenue: number;
  ci90RevLow: number;
  ci90RevHigh: number;
  roi: number;
  ci90RoiLow: number;
  ci90RoiHigh: number;
  mroi: number;
  ci90MroiLow: number;
  ci90MroiHigh: number;
  saturationPct: number;
  contributionSharePct: number;
  totalRevContributionPct: number;
  adstockDecay: number;
  platformReportedRoas: number;
  hillSlopeS: number;
  hillHalfSatK: number;
  hillMaxBeta: number;
}

export interface MeridianModelSummary {
  modelVersion: string;
  clientName: string;
  agencyName: string;
  modelingWindow: string;
  rSquared: number;
  mape: number;
  wMape: number;
  rHatMax: number;
  totalRevenue: number;
  paidIncrementalRevenue: number;
  organicBaselineRevenue: number;
  baselinePctOfTotal: number;
  baselineDriverNote: string;
  totalMediaSpend: number;
  blendedRoi: number;
  channels: ChannelSummaryMetric[];
}

export interface ResponseCurvePoint {
  channel: string;
  spendMultiplier: number;
  spend: number;
  incrementalRevenue: number;
  roi: number;
  mroi: number;
  saturationPct: number;
  isCurrentSpend: boolean;
}

export type ScenarioId =
  | 'Historical_Baseline'
  | 'Fixed_Budget_Optimal'
  | 'Growth_Plus_15pct_Optimal'
  | 'Target_mROI_2_0_Flexible';

export interface ScenarioChannelAllocation {
  channel: string;
  baselineSpend: number;
  recommendedSpend: number;
  spendDelta: number;
  spendDeltaPct: number;
  projectedIncrementalRevenue: number;
  projectedRoi: number;
  projectedMroi: number;
  projectedSaturationPct: number;
}

export interface BudgetScenario {
  id: ScenarioId;
  label: string;
  description: string;
  totalSpend: number;
  spendDeltaVsBaseline: number;
  projectedIncrementalRevenue: number;
  revenueLiftVsBaseline: number;
  revenueLiftPct: number;
  blendedRoi: number;
  targetMroiFloor: number | null;
  allocations: ScenarioChannelAllocation[];
}

export type TrustTier =
  | 'Validated'
  | 'Validated (with Uncertainty Flags)'
  | 'Directional'
  | 'At Risk'
  | 'Not Assessable';

export interface ExecutiveReadoutPayload {
  boxA_verifiedFindings: string;
  boxB_blindspotsAndHypotheses: string;
  generatedAt: string;
}

export type ExperimentStatus = 'Proposed' | 'Approved' | 'Live' | 'Validated';

export interface ValidationExperiment {
  id: string;
  scenarioId: ScenarioId;
  channel: string;
  title: string;
  methodology: string;
  durationWeeks: number;
  targetSpendShift: string;
  successCriterion: string;
  owner: string;
  status: ExperimentStatus;
  notes: string;
}

export interface TrackBDataset {
  rawFeedCsv: string;
  cleanFeedCsv: string;
  modelSummary: MeridianModelSummary;
  responseCurvesCsv: string;
  budgetScenarios: BudgetScenario[];
  sourceLabels: {
    rawFeed: string;
    cleanFeed: string;
    modelSummary: string;
    responseCurves: string;
    budgetScenarios: string;
  };
}
