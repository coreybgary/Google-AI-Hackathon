import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Compass,
  HelpCircle,
} from 'lucide-react';
import {
  BudgetScenario,
  MeridianModelSummary,
  QAAuditReport,
  TrustTier,
  ValidationExperiment,
} from '../types/meridian';
import { InfoTip } from './InfoTip';

interface TrustScorecardHeaderProps {
  isFeedLocked: boolean;
  qaReport: QAAuditReport;
  modelSummary: MeridianModelSummary;
  activeScenario?: BudgetScenario;
  experiments: ValidationExperiment[];
}

interface DimensionCard {
  id: string;
  name: string;
  tier: TrustTier;
  metricLine: string;
  subNote: string;
}

function getTierStyles(tier: TrustTier) {
  switch (tier) {
    case 'Validated':
      return {
        text: 'text-emerald-700',
        bg: 'bg-emerald-50/40',
        Icon: CheckCircle2,
      };
    case 'Validated (with Uncertainty Flags)':
      return {
        text: 'text-amber-700',
        bg: 'bg-amber-50/40',
        Icon: AlertTriangle,
      };
    case 'Directional':
      return {
        text: 'text-sky-700',
        bg: 'bg-sky-50/40',
        Icon: Compass,
      };
    case 'At Risk':
      return {
        text: 'text-red-700',
        bg: 'bg-red-50/50',
        Icon: AlertOctagon,
      };
    case 'Not Assessable':
    default:
      return {
        text: 'text-slate-600',
        bg: 'bg-slate-50',
        Icon: HelpCircle,
      };
  }
}

export const TrustScorecardHeader: React.FC<TrustScorecardHeaderProps> = ({
  isFeedLocked,
  qaReport,
  modelSummary,
  activeScenario,
  experiments,
}) => {
  const defectCount = qaReport.findings.filter(
    (f) => f.severity !== 'verified'
  ).length;

  const dataTrustTier: TrustTier = isFeedLocked
    ? 'Validated'
    : defectCount > 0 || !qaReport.canLockFeed
      ? 'At Risk'
      : 'Directional';

  const flaggedResultChannel =
    modelSummary.channels.find((c) => c.channel === 'Linear_TV') ??
    modelSummary.channels.find((c) => c.mroi < 1.0) ??
    [...modelSummary.channels].sort(
      (a, b) => a.totalRevContributionPct - b.totalRevContributionPct
    )[0];
  const validatedExpCount = experiments.filter(
    (e) => e.status === 'Validated'
  ).length;
  const liveOrApprovedExpCount = experiments.filter(
    (e) => e.status === 'Live' || e.status === 'Approved'
  ).length;

  const measurementTier: TrustTier =
    validatedExpCount >= 2 ? 'Validated' : 'Directional';

  const outOfBoundsCount = activeScenario
    ? activeScenario.allocations.filter(
        (a) => a.spendDeltaPct < -30 || a.spendDeltaPct > 35
      ).length
    : 0;

  const decisionTier: TrustTier =
    outOfBoundsCount > 0 ? 'Validated (with Uncertainty Flags)' : 'Validated';

  const dimensions: DimensionCard[] = [
    {
      id: 'data',
      name: '1. Data Trust',
      tier: dataTrustTier,
      metricLine: isFeedLocked
        ? `${qaReport.schemaCompliancePct.toFixed(1)}% · ${qaReport.cleanRowCount}/${qaReport.canonicalTargetRows} locked`
        : `${defectCount} partner defects · ${qaReport.schemaCompliancePct.toFixed(1)}% staged`,
      subNote: isFeedLocked
        ? 'Multi-partner QA fixes approved & SHA-256 locked'
        : 'Raw feed defects require analyst approval before lock',
    },
    {
      id: 'model',
      name: '2. Model Trust',
      tier: modelSummary.rHatMax < 1.05 ? 'Validated' : 'At Risk',
      metricLine: `R² ${modelSummary.rSquared.toFixed(3)} · MAPE ${(modelSummary.mape * 100).toFixed(1)}% · wMAPE ${(modelSummary.wMape * 100).toFixed(1)}% · R̂ ${modelSummary.rHatMax.toFixed(3)}`,
      subNote: 'Converged MCMC; predictive fit ≠ guaranteed causal truth',
    },
    {
      id: 'result',
      name: '3. Result Trust',
      tier: 'Validated (with Uncertainty Flags)',
      metricLine: flaggedResultChannel
        ? `${flaggedResultChannel.channel}: ${flaggedResultChannel.totalRevContributionPct.toFixed(2)}% rev · ${flaggedResultChannel.mroi.toFixed(2)}x mROI [${flaggedResultChannel.ci90MroiLow.toFixed(2)}–${flaggedResultChannel.ci90MroiHigh.toFixed(2)}]`
        : `90% credible intervals surfaced across ${modelSummary.channels.length} channels`,
      subNote: 'Surfaces 90% CIs & sub-break-even channel uncertainty',
    },
    {
      id: 'decision',
      name: '4. Decision Trust',
      tier: decisionTier,
      metricLine:
        outOfBoundsCount > 0
          ? `${outOfBoundsCount} shift(s) exceed [-30%, +35%] guardrail`
          : 'mROI + Hill curves · [-30%, +35%] guardrails met',
      subNote: 'Evaluates reallocation strictly on marginal ROI',
    },
    {
      id: 'measurement',
      name: '5. Measurement Trust',
      tier: measurementTier,
      metricLine: `${validatedExpCount} validated · ${liveOrApprovedExpCount} active · ${experiments.length} geo-lift tests`,
      subNote: 'Requires Geo-Lift holdouts & platform reconciliation',
    },
  ];

  return (
    <section
      aria-label="5-Dimension MMM Trust Scorecard"
      className="bg-white border-b border-slate-200 no-print"
    >
      <div className="max-w-[1380px] mx-auto px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <span>5-Dimension MMM Trust Scorecard</span>
            <InfoTip term="5-Dimension MMM Trust Scorecard" />
          </div>
          <div className="text-[11px] text-slate-500">
            Independent evidence-based tiers (never a single blended reliability score)
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-slate-200 pt-2">
          {dimensions.map((dim) => {
            const style = getTierStyles(dim.tier);
            const TierIcon = style.Icon;
            return (
              <div
                key={dim.id}
                className={`px-3 py-2 first:lg:pl-0 last:lg:pr-0 ${style.bg} lg:bg-transparent`}
              >
                <div className="text-[11px] font-medium text-slate-500">
                  {dim.name}
                </div>
                <div
                  className={`mt-0.5 flex items-center gap-1.5 text-xs font-semibold ${style.text}`}
                >
                  <TierIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-tight">{dim.tier}</span>
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-800 truncate" title={dim.metricLine}>
                  {dim.metricLine}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  {dim.subNote}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
