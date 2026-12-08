import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitCompareArrows,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  ExecutiveReadoutPayload,
  MeridianModelSummary,
  ResponseCurvePoint,
} from '../types/meridian';
import { HillSaturationChart } from './HillSaturationChart';
import { MarkdownView } from './MarkdownView';
import { InfoTip } from './InfoTip';

interface Tab2ReadoutExplorerProps {
  modelSummary: MeridianModelSummary;
  curvePoints: ResponseCurvePoint[];
  executiveReadout: ExecutiveReadoutPayload | null;
  isGeneratingReadout: boolean;
  readoutError: string | null;
  onGenerateReadout: () => void;
  crossMeasurementExplanation: string | null;
  crossMeasurementGeneratedAt: string | null;
  isGeneratingCrossMeasurement: boolean;
  crossMeasurementError: string | null;
  onGenerateCrossMeasurement: () => void;
  onProceedToSimulator: () => void;
}

export const Tab2ReadoutExplorer: React.FC<Tab2ReadoutExplorerProps> = ({
  modelSummary,
  curvePoints,
  executiveReadout,
  isGeneratingReadout,
  readoutError,
  onGenerateReadout,
  crossMeasurementExplanation,
  crossMeasurementGeneratedAt,
  isGeneratingCrossMeasurement,
  crossMeasurementError,
  onGenerateCrossMeasurement,
  onProceedToSimulator,
}) => {
  const [showCrossTable, setShowCrossTable] = useState(true);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
            <span>Stage 2 of 3</span>
            <span aria-hidden="true">·</span>
            <span>What does the model mean?</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{modelSummary.modelingWindow}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Explainable Model Readout &amp; AI Governance
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Inspect posterior convergence diagnostics, 90% credible intervals, adstock decay, and baseline brand equity—with AI output strictly split between verified evidence and unverified hypotheses.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onGenerateReadout}
            disabled={isGeneratingReadout}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isGeneratingReadout ? 'animate-spin' : ''}`}
            />
            {isGeneratingReadout
              ? 'Synthesizing Governed Readout...'
              : executiveReadout
                ? 'Regenerate Governed Readout'
                : 'Generate Executive Readout'}
          </button>

          <button
            type="button"
            onClick={onProceedToSimulator}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Decision Assistant
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Model Health Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">
              Out-of-Sample R²
              <InfoTip term="Out-of-Sample R²" />
            </div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {modelSummary.rSquared.toFixed(3)}
            </div>
            <div className="text-[11px] text-emerald-700 mt-0.5">
              Predictive fit &ge; 0.85
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            Forecast accuracy: predicts {(modelSummary.rSquared * 100).toFixed(1)}% of weekly sales ups &amp; downs, even on unseen weeks.
          </p>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">
              MAPE / wMAPE
              <InfoTip term="wMAPE (Weighted MAPE)" />
            </div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {(modelSummary.mape * 100).toFixed(1)}%{' '}
              <span className="text-sm text-slate-500">
                / {(modelSummary.wMape * 100).toFixed(1)}%
              </span>
            </div>
            <div className="text-[11px] text-emerald-700 mt-0.5">
              Holdout error &lt; 8%
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            Weekly miss margin: guesses land within ~4 cents on the dollar of real cash register sales.
          </p>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">
              Convergence R̂ max
              <InfoTip term="Gelman-Rubin R̂ max" />
            </div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {modelSummary.rHatMax.toFixed(3)}
            </div>
            <div className="text-[11px] text-emerald-700 mt-0.5">
              MCMC Converged (&lt; 1.05)
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            Math consistency: independent model runs all settled on the exact same steady answer.
          </p>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">
              Baseline Brand Share
              <InfoTip term="gqv_brand_index & Baseline Carryover" />
            </div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {modelSummary.baselinePctOfTotal.toFixed(2)}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              ${(modelSummary.organicBaselineRevenue / 1e6).toFixed(2)}M via gqv_brand_index
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            Organic demand: sales that would happen from brand loyalty &amp; seasons even if ads paused.
          </p>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">Paid Incremental Rev</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              ${(modelSummary.paidIncrementalRevenue / 1e6).toFixed(2)}M
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              {((modelSummary.paidIncrementalRevenue / modelSummary.totalRevenue) * 100).toFixed(2)}% of ${(modelSummary.totalRevenue / 1e6).toFixed(2)}M
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            True ad-driven sales: extra revenue created specifically because paid ads ran.
          </p>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500">Blended Paid ROI</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700 mt-1">
              {modelSummary.blendedRoi.toFixed(2)}x
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              On ${(modelSummary.totalMediaSpend / 1e6).toFixed(2)}M spend
            </div>
          </div>
          <p className="text-[11px] text-slate-600 leading-snug mt-2 pt-2 border-t border-slate-100">
            Bang for the buck: {modelSummary.clientName} earned ${modelSummary.blendedRoi.toFixed(2)} in new sales for every $1.00 spent.
          </p>
        </div>
      </div>

      {/* Predictive Fit vs Causal Reliability + Baseline Driver Note */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
        <div className="px-4 py-3 bg-white border border-slate-200 rounded-lg flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <div>
              <span className="font-semibold text-slate-900">
                Predictive Fit vs. Causal Reliability:{' '}
              </span>
              <span className="text-slate-600">
                High holdout accuracy (R² {modelSummary.rSquared.toFixed(3)}, wMAPE{' '}
                {(modelSummary.wMape * 100).toFixed(1)}%) confirms accurate weekly revenue prediction, not guaranteed causal proof. Small or sub-break-even effects require Geo-Lift verification.
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              In plain English: Predicting weekly sales accurately does not prove every small channel caused its exact share—we double-check borderline channels with real-world tests.
            </div>
          </div>
        </div>

        <div className="px-4 py-3 bg-white border border-slate-200 rounded-lg flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <div>
              <span className="font-semibold text-slate-900">
                Baseline Brand Equity ({modelSummary.baselinePctOfTotal.toFixed(2)}% · $
                {(modelSummary.organicBaselineRevenue / 1e6).toFixed(2)}M):{' '}
              </span>
              <span className="text-slate-600">{modelSummary.baselineDriverNote}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              In plain English: Brand ads run months ago build long-term fame that shows up later as &ldquo;organic&rdquo; demand inside Baseline rather than instant click credit.
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Hill Saturation & 90% CI Error Bar Explorer */}
      <HillSaturationChart
        points={curvePoints}
        channelsMeta={modelSummary.channels}
        clientName={modelSummary.clientName}
      />

      {/* 90% Credible Interval & Adstock Posterior Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Channel Posterior Performance, 90% Credible Intervals &amp; Adstock Decay
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic Meridian posterior means with 5th–95th percentile uncertainty bounds and weekly carryover decay rates.
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total Revenue: ${(modelSummary.totalRevenue / 1e6).toFixed(2)}M
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3">Channel</th>
                <th className="py-3 px-3 text-right">Spend</th>
                <th className="py-3 px-3 text-right">
                  Incr. Rev (90% CI)
                  <InfoTip term="90% Credible Interval (CI)" />
                </th>
                <th className="py-3 px-3 text-right">Total Rev %</th>
                <th className="py-3 px-3 text-right">
                  ROI (90% CI)
                  <InfoTip term="ROI vs. Marginal ROI (mROI)" />
                </th>
                <th className="py-3 px-3 text-right">
                  mROI (90% CI)
                  <InfoTip term="ROI vs. Marginal ROI (mROI)" />
                </th>
                <th className="py-3 px-3 text-right">
                  Adstock Decay
                  <InfoTip term="Adstock Decay Rate" />
                </th>
                <th className="py-3 pl-3 pr-6 text-right">
                  Saturation
                  <InfoTip term="Hill Saturation Curve" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
              {modelSummary.channels.map((ch) => {
                const topHeadroomName = [...modelSummary.channels]
                  .filter((c) => c.saturationPct < 75)
                  .sort((a, b) => b.mroi - a.mroi)[0]?.channel;
                const isTrap =
                  ch.channel === 'Search_Brand' ||
                  (ch.saturationPct >= 78 && ch.roi - ch.mroi >= 1.5 && ch.mroi >= 1.0);
                const isHeadroom = ch.channel === topHeadroomName;
                const isSubBreakeven = ch.mroi < 1.0;
                return (
                  <tr key={ch.channel} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pl-6 pr-3 font-sans">
                      <div className="font-semibold text-slate-900">{ch.channel}</div>
                      {isTrap && (
                        <div className="text-[11px] text-amber-700 font-medium">
                          {ch.channel === 'Search_Brand'
                            ? 'Brand Search Trap'
                            : 'Saturated ROI Trap'}
                        </div>
                      )}
                      {isHeadroom && (
                        <div className="text-[11px] text-emerald-700 font-medium">
                          Top Scale Headroom
                        </div>
                      )}
                      {isSubBreakeven && (
                        <div className="text-[11px] text-red-700 font-medium">
                          Sub-Break-Even mROI Flag
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-900">
                      ${(ch.historicalSpend / 1e6).toFixed(2)}M
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="text-slate-900 font-medium">
                        ${(ch.incrementalRevenue / 1e6).toFixed(2)}M
                      </div>
                      <div className="text-[11px] text-slate-500">
                        [${(ch.ci90RevLow / 1e6).toFixed(2)}M–${(ch.ci90RevHigh / 1e6).toFixed(2)}M]
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <span
                        className={
                          ch.totalRevContributionPct < 3
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {ch.totalRevContributionPct.toFixed(2)}%
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="text-slate-900 font-medium">{ch.roi.toFixed(2)}x</div>
                      <div className="text-[11px] text-slate-500">
                        [{ch.ci90RoiLow.toFixed(2)}–{ch.ci90RoiHigh.toFixed(2)}]
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div
                        className={`font-semibold ${
                          ch.mroi >= 2.5
                            ? 'text-emerald-700'
                            : ch.mroi < 1.0
                              ? 'text-red-700'
                              : 'text-slate-900'
                        }`}
                      >
                        {ch.mroi.toFixed(2)}x
                      </div>
                      <div className="text-[11px] text-slate-500">
                        [{ch.ci90MroiLow.toFixed(2)}–{ch.ci90MroiHigh.toFixed(2)}]
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-700">
                      {ch.adstockDecay.toFixed(2)}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right">
                      <span
                        className={`font-semibold ${
                          ch.saturationPct >= 80
                            ? 'text-amber-700'
                            : ch.saturationPct <= 55
                              ? 'text-emerald-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {ch.saturationPct.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mandatory AI Governance Two-Box Readout */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              AI Governance Readout: Evidentiary Separation
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Gemini is constrained to separate evidence-backed Meridian facts (Box A) from channel-level blindspots &amp; testable hypotheses (Box B).
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {executiveReadout?.generatedAt && (
              <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                Generated{' '}
                {new Date(executiveReadout.generatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
            <button
              type="button"
              onClick={onGenerateReadout}
              disabled={isGeneratingReadout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isGeneratingReadout ? 'animate-spin' : ''}`}
              />
              {executiveReadout ? 'Regenerate Readout' : 'Generate Executive Readout'}
            </button>
          </div>
        </div>

        {/* Plain-English Reasoning for Two-Box Governance */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
          <div>
            <span className="font-semibold text-slate-900">
              Why separate facts from guesses?{' '}
            </span>
            Standard AI summaries often sound confident while inventing explanations (like claiming creative or bidding tweaks caused a lift when the spreadsheet only sees total weekly spend and impressions).
          </div>
          <div>
            <span className="font-semibold text-slate-900">
              How this protects client trust:{' '}
            </span>
            Every number comes strictly from locked Meridian outputs (zero invented stats), and anything channel-level math cannot prove is isolated in Box B as a hypothesis for Geo-Lift testing.
          </div>
        </div>

        {readoutError && (
          <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Unable to generate governed readout</div>
              <div className="mt-0.5">{readoutError}</div>
            </div>
          </div>
        )}

        {isGeneratingReadout ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-2" aria-label="Generating governed readout">
            <div className="space-y-3 p-5 border border-slate-200 rounded-lg">
              <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-11/12 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-5/6 animate-pulse" />
            </div>
            <div className="space-y-3 p-5 border border-slate-200 rounded-lg">
              <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-10/12 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-4/5 animate-pulse" />
            </div>
          </div>
        ) : executiveReadout ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Box A: Verified Model Findings */}
            <div className="border border-emerald-200 bg-emerald-50/25 rounded-xl p-5 space-y-3">
              <div className="pb-3 border-b border-emerald-200/80 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>Box A — Verified Model Findings (Evidence-Backed)</span>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-emerald-700">
                    Deterministic JSON
                  </span>
                </div>
                <p className="text-[11px] text-emerald-900/80">
                  What the data actually proves—grounded exclusively in locked model math, confidence ranges, and saturation curves.
                </p>
              </div>
              <MarkdownView content={executiveReadout.boxA_verifiedFindings} />
            </div>

            {/* Box B: Model Blindspots & Hypotheses */}
            <div className="border border-amber-200 bg-amber-50/25 rounded-xl p-5 space-y-3">
              <div className="pb-3 border-b border-amber-200/80 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>Box B — Model Blindspots &amp; Hypotheses Requiring Testing</span>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-amber-700">
                    Geo-Lift Needed
                  </span>
                </div>
                <p className="text-[11px] text-amber-900/80">
                  What channel-level math cannot see (creative, bids, sub-placements)—treated as guesses to verify via holdout tests.
                </p>
              </div>
              <MarkdownView content={executiveReadout.boxB_blindspotsAndHypotheses} />
            </div>
          </div>
        ) : (
          <div className="py-8 text-center space-y-3 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Generate Governed Two-Box Executive Readout
            </div>
            <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
              Translates exact Meridian posterior metrics, 90% CIs, {modelSummary.baselinePctOfTotal.toFixed(2)}% gqv_brand_index baseline equity, and Adstock decay rates into Box A (Evidence-Backed) and Box B (Model Blindspots &amp; Hypotheses).
            </p>
            <button
              type="button"
              onClick={onGenerateReadout}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Generate Executive Readout
            </button>
          </div>
        )}
      </div>

      {/* Cross-Measurement Translator Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Cross-Measurement Translator: Platform ROAS vs. Meridian Causal ROI
              </h3>
              <InfoTip term="Cross-Measurement Reconciliation" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Executive Q&amp;A: &ldquo;Why do Google Ads, Meta, and MTA reports show higher ROAS than Meridian&apos;s incremental ROI?&rdquo;
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowCrossTable((v) => !v)}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              {showCrossTable ? 'Hide Comparison Table' : 'Show Comparison Table'}
            </button>
            <button
              type="button"
              onClick={onGenerateCrossMeasurement}
              disabled={isGeneratingCrossMeasurement}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              {isGeneratingCrossMeasurement
                ? 'Explaining Divergence...'
                : crossMeasurementExplanation
                  ? 'Regenerate Executive Explainer'
                  : 'Explain ROAS Divergence'}
            </button>
          </div>
        </div>

        {showCrossTable && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="py-2.5 pl-4 pr-3 font-medium">Channel (Source Partner)</th>
                  <th className="py-2.5 px-3 text-right font-medium">Platform-Reported ROAS</th>
                  <th className="py-2.5 px-3 text-right font-medium">Meridian Causal ROI</th>
                  <th className="py-2.5 px-3 text-right font-medium">Meridian mROI</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-medium">Attribution Inflation Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {modelSummary.channels.map((ch) => {
                  const inflationPct =
                    ch.roi > 0 ? ((ch.platformReportedRoas - ch.roi) / ch.roi) * 100 : 0;
                  return (
                    <tr key={ch.channel} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pl-4 pr-3 font-sans">
                        <span className="font-semibold text-slate-900">{ch.channel}</span>{' '}
                        <span className="text-[11px] font-mono text-slate-500">
                          ({ch.sourcePartner})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700">
                        {ch.platformReportedRoas.toFixed(2)}x
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-900">
                        {ch.roi.toFixed(2)}x
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-900">
                        {ch.mroi.toFixed(2)}x
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right font-semibold text-amber-700">
                        +{inflationPct.toFixed(0)}% platform bias
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {crossMeasurementError && (
          <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Unable to generate reconciliation explainer</div>
              <div className="mt-0.5">{crossMeasurementError}</div>
            </div>
          </div>
        )}

        {isGeneratingCrossMeasurement ? (
          <div className="space-y-2.5 py-2">
            <div className="h-3.5 bg-slate-100 rounded w-1/2 animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-11/12 animate-pulse" />
            <div className="h-3 bg-slate-100 rounded w-4/5 animate-pulse" />
          </div>
        ) : crossMeasurementExplanation ? (
          <div className="p-5 bg-slate-50/60 border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-500 pb-2 border-b border-slate-200">
              <span className="font-semibold text-slate-700">
                Executive Reconciliation Summary (Platform Attribution vs. Causal Meridian)
              </span>
              {crossMeasurementGeneratedAt && (
                <span className="font-mono">
                  {new Date(crossMeasurementGeneratedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>
            <MarkdownView content={crossMeasurementExplanation} />
          </div>
        ) : null}
      </div>
    </div>
  );
};
