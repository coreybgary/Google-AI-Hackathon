import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileDown,
  FlaskConical,
  Plus,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  BudgetScenario,
  ExperimentStatus,
  MeridianModelSummary,
  QAProvenanceManifest,
  ScenarioId,
  ValidationExperiment,
} from '../types/meridian';
import { MarkdownView } from './MarkdownView';
import { InfoTip } from './InfoTip';

interface Tab3BudgetSimulatorProps {
  scenarios: BudgetScenario[];
  selectedScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  modelSummary: MeridianModelSummary;
  briefDraft: string;
  onChangeBriefDraft: (next: string) => void;
  isGeneratingBrief: boolean;
  briefError: string | null;
  onGenerateBrief: (analystNotes: string) => void;
  isSignedOff: boolean;
  analystName: string;
  onChangeAnalystName: (name: string) => void;
  signedOffAt: string | null;
  onToggleSignOff: (approved: boolean) => void;
  provenanceManifest: QAProvenanceManifest;
  experiments: ValidationExperiment[];
  onUpdateExperiment: (
    id: string,
    patch: Partial<Pick<ValidationExperiment, 'status' | 'owner' | 'notes'>>
  ) => void;
  onAddExperiment: (experiment: ValidationExperiment) => void;
}

const EXPERIMENT_STATUSES: ExperimentStatus[] = [
  'Proposed',
  'Approved',
  'Live',
  'Validated',
];

function getStatusBadgeClass(status: ExperimentStatus): string {
  switch (status) {
    case 'Validated':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    case 'Live':
      return 'text-sky-800 bg-sky-50 border-sky-200';
    case 'Approved':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'Proposed':
    default:
      return 'text-slate-700 bg-slate-100 border-slate-200';
  }
}

export const Tab3BudgetSimulator: React.FC<Tab3BudgetSimulatorProps> = ({
  scenarios,
  selectedScenarioId,
  onSelectScenario,
  modelSummary,
  briefDraft,
  onChangeBriefDraft,
  isGeneratingBrief,
  briefError,
  onGenerateBrief,
  isSignedOff,
  analystName,
  onChangeAnalystName,
  signedOffAt,
  onToggleSignOff,
  provenanceManifest,
  experiments,
  onUpdateExperiment,
  onAddExperiment,
}) => {
  const [analystNotes, setAnalystNotes] = useState('');
  const [editorMode, setEditorMode] = useState<'preview' | 'edit'>('preview');
  const [showAllScenariosExp, setShowAllScenariosExp] = useState(false);
  const [showAddExpForm, setShowAddExpForm] = useState(false);

  const [newExpTitle, setNewExpTitle] = useState('');
  const [newExpChannel, setNewExpChannel] = useState<string>(
    modelSummary.channels[0]?.channel ?? 'YouTube'
  );
  const [newExpMethodology, setNewExpMethodology] = useState('Matched-Market Geo-Lift Holdout');
  const [newExpWeeks, setNewExpWeeks] = useState(4);
  const [newExpShift, setNewExpShift] = useState('');
  const [newExpCriterion, setNewExpCriterion] = useState('');

  const activeScenario =
    scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0];

  const visibleExperiments = useMemo(() => {
    if (showAllScenariosExp) return experiments;
    return experiments.filter((e) => e.scenarioId === activeScenario?.id);
  }, [experiments, showAllScenariosExp, activeScenario]);

  const statusCounts = useMemo(() => {
    const counts: Record<ExperimentStatus, number> = {
      Proposed: 0,
      Approved: 0,
      Live: 0,
      Validated: 0,
    };
    for (const exp of experiments) {
      counts[exp.status] += 1;
    }
    return counts;
  }, [experiments]);

  if (!activeScenario) return null;

  const maxAbsDelta = Math.max(
    1,
    ...activeScenario.allocations.map((a) => Math.abs(a.spendDelta))
  );

  const positiveShiftTotal = activeScenario.allocations
    .filter((a) => a.spendDelta > 0)
    .reduce((sum, a) => sum + a.spendDelta, 0);
  const negativeShiftTotal = activeScenario.allocations
    .filter((a) => a.spendDelta < 0)
    .reduce((sum, a) => sum + a.spendDelta, 0);

  const handleCreateExperiment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExpTitle.trim() || !newExpCriterion.trim()) return;
    onAddExperiment({
      id: `exp-custom-${Date.now()}`,
      scenarioId: activeScenario.id,
      channel: newExpChannel,
      title: newExpTitle.trim(),
      methodology: newExpMethodology.trim() || 'Matched-Market Geo-Lift Holdout',
      durationWeeks: Math.max(1, Number(newExpWeeks) || 4),
      targetSpendShift: newExpShift.trim() || 'Scenario-aligned reallocation',
      successCriterion: newExpCriterion.trim(),
      owner: analystName.trim() || 'Spark Foundry Analytics Lead',
      status: 'Proposed',
      notes: 'Added during analyst decision review.',
    });
    setNewExpTitle('');
    setNewExpShift('');
    setNewExpCriterion('');
    setShowAddExpForm(false);
  };

  const scenarioExperiments = experiments.filter(
    (e) => e.scenarioId === activeScenario.id
  );

  const buildFullExportMarkdown = () => {
    const tableLines = [
      '| Channel | Baseline Spend | Recommended Spend | Spend Delta | Guardrail [-30%, +35%] | Projected Incr. Rev | Projected ROI | Projected mROI |',
      '|---|---:|---:|---:|---|---:|---:|---:|',
      ...activeScenario.allocations.map((a) => {
        const sign = a.spendDelta > 0 ? '+' : '';
        const inBounds = a.spendDeltaPct >= -30 && a.spendDeltaPct <= 35;
        return `| ${a.channel} | $${(a.baselineSpend / 1e6).toFixed(2)}M | $${(
          a.recommendedSpend / 1e6
        ).toFixed(2)}M | ${sign}$${Math.round(a.spendDelta / 1000)}k (${sign}${a.spendDeltaPct.toFixed(
          1
        )}%) | ${inBounds ? 'Within Bounds' : 'Requires Geo-Lift Sign-Off'} | $${(
          a.projectedIncrementalRevenue / 1e6
        ).toFixed(2)}M | ${a.projectedRoi.toFixed(2)}x | ${a.projectedMroi.toFixed(2)}x |`;
      }),
    ].join('\n');

    const expLines =
      scenarioExperiments.length > 0
        ? [
            '| Status | Experiment | Channel | Duration | Success Criterion | Owner |',
            '|---|---|---|---:|---|---|',
            ...scenarioExperiments.map(
              (exp) =>
                `| ${exp.status} | ${exp.title} | ${exp.channel} | ${exp.durationWeeks}w | ${exp.successCriterion} | ${exp.owner} |`
            ),
          ].join('\n')
        : '_No validation experiments linked to this baseline scenario._';

    return `# ${modelSummary.clientName} — Meridian Client Decision Brief
**Prepared by:** ${modelSummary.agencyName} (${analystName || 'Media Analytics Lead'})
**Scenario:** ${activeScenario.label}
**Approval Status:** Approved & Signed Off (${
      signedOffAt ? new Date(signedOffAt).toLocaleString() : new Date().toLocaleString()
    })
**Model Diagnostics:** R² = ${modelSummary.rSquared.toFixed(3)} · MAPE = ${(
      modelSummary.mape * 100
    ).toFixed(1)}% · wMAPE = ${(modelSummary.wMape * 100).toFixed(1)}% · R̂ max = ${modelSummary.rHatMax.toFixed(3)}

---

${briefDraft}

---

## Deterministic Scenario Allocation Table
- **Total Media Spend:** $${(activeScenario.totalSpend / 1e6).toFixed(2)}M
- **Projected Incremental Revenue:** $${(
      activeScenario.projectedIncrementalRevenue / 1e6
    ).toFixed(2)}M
- **Incremental Lift vs. Baseline:** +$${(
      activeScenario.revenueLiftVsBaseline / 1e6
    ).toFixed(2)}M (+${activeScenario.revenueLiftPct.toFixed(2)}%)
- **Projected Blended ROI:** ${activeScenario.blendedRoi.toFixed(2)}x

${tableLines}

---

## Measurement Accountability & Validation Experiment Plan
${expLines}

---

## QA Gate Provenance Manifest
- **Schema Compliance:** ${provenanceManifest.schemaCompliancePct.toFixed(1)}% (${provenanceManifest.cleanRowCount} canonical cells)
- **Raw Feed SHA-256:** \`${provenanceManifest.rawSha256}\`
- **Locked Clean Feed SHA-256:** \`${provenanceManifest.cleanSha256}\`
- **Applied Deterministic Repairs:** ${provenanceManifest.activeFixIds.join(', ')}
`;
  };

  const handleDownloadMarkdown = () => {
    const md = buildFullExportMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug = (modelSummary.clientName || 'Client')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}_Client_Decision_Brief_${activeScenario.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    window.print();
  };

  const handleApproveAndExportBrief = () => {
    if (!briefDraft.trim() || !analystName.trim()) return;
    if (!isSignedOff) {
      onToggleSignOff(true);
    }
    handleDownloadMarkdown();
  };

  return (
    <div className="space-y-6">
      {/* Header (hidden during print) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
            <span>Stage 3 of 3</span>
            <span aria-hidden="true">·</span>
            <span>What should we do?</span>
            <span aria-hidden="true">·</span>
            <span>{modelSummary.clientName}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Decision Assistant &amp; Measurement Accountability Tracker
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Simulate deterministic budget scenarios inside [-30%, +35%] spend guardrails, assign Geo-Lift validation tests, and approve the final client decision brief.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={!isSignedOff || !briefDraft.trim()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Export PDF Brief
          </button>
          <button
            type="button"
            onClick={handleApproveAndExportBrief}
            disabled={!briefDraft.trim() || !analystName.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Approve &amp; Export Client Decision Brief
          </button>
        </div>
      </div>

      {/* Scenario Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 no-print">
        {scenarios.map((sc) => {
          const isSelected = sc.id === activeScenario.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScenario(sc.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold truncate">{sc.id.replace(/_/g, ' ')}</span>
                <span
                  className={`text-xs font-mono tabular-nums font-semibold shrink-0 ${
                    isSelected ? 'text-emerald-300' : 'text-emerald-700'
                  }`}
                >
                  {sc.blendedRoi.toFixed(2)}x ROI
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-semibold font-mono tabular-nums">
                  ${(sc.totalSpend / 1e6).toFixed(2)}M
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  spend
                </span>
              </div>
              <div
                className={`mt-1.5 text-xs font-mono tabular-nums ${
                  isSelected ? 'text-emerald-300' : 'text-slate-600'
                }`}
              >
                {sc.revenueLiftVsBaseline > 0
                  ? `+$${(sc.revenueLiftVsBaseline / 1e6).toFixed(2)}M (+${sc.revenueLiftPct.toFixed(2)}%) lift`
                  : `Baseline reference ($${(sc.projectedIncrementalRevenue / 1e6).toFixed(2)}M rev)`}
              </div>
            </button>
          );
        })}
      </div>

      {/* Deterministic Scenario Details & Channel Delta Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeScenario.label} — Channel Spend Deltas &amp; [-30%, +35%] Guardrails
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{activeScenario.description}</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
            <span className="text-emerald-700 font-semibold">
              Inflows: +${(positiveShiftTotal / 1e6).toFixed(2)}M
            </span>
            <span className="text-red-700 font-semibold">
              Outflows: -${(Math.abs(negativeShiftTotal) / 1e6).toFixed(2)}M
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3">Channel</th>
                <th className="py-3 px-3 text-right">Baseline Spend</th>
                <th className="py-3 px-3 text-right">Scenario Spend</th>
                <th className="py-3 px-3 text-right">Spend Delta</th>
                <th className="py-3 px-3 w-40">Reallocation Bar</th>
                <th className="py-3 px-3 text-center">Guardrail [-30%, +35%]</th>
                <th className="py-3 px-3 text-right">Proj. Incr. Rev</th>
                <th className="py-3 px-3 text-right">
                  Proj. ROI
                  <InfoTip term="ROI vs. Marginal ROI (mROI)" />
                </th>
                <th className="py-3 pl-3 pr-6 text-right">
                  Proj. mROI
                  <InfoTip term="ROI vs. Marginal ROI (mROI)" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-mono tabular-nums">
              {activeScenario.allocations.map((row) => {
                const isPositive = row.spendDelta > 0;
                const isNegative = row.spendDelta < 0;
                const barWidthPct = Math.round((Math.abs(row.spendDelta) / maxAbsDelta) * 100);
                const withinGuardrail =
                  row.spendDeltaPct >= -30 && row.spendDeltaPct <= 35;
                return (
                  <tr key={row.channel} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pl-6 pr-3 font-sans font-semibold text-slate-900">
                      {row.channel}
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-600">
                      ${(row.baselineSpend / 1e6).toFixed(2)}M
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-slate-900">
                      ${(row.recommendedSpend / 1e6).toFixed(2)}M
                    </td>
                    <td
                      className={`py-3.5 px-3 text-right font-semibold ${
                        isPositive
                          ? 'text-emerald-700'
                          : isNegative
                            ? 'text-red-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {row.spendDelta === 0
                        ? '$0'
                        : `$${Math.round(row.spendDelta / 1000).toLocaleString()}k`}{' '}
                      <span className="font-normal text-slate-500">
                        ({isPositive ? '+' : ''}
                        {row.spendDeltaPct.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center h-4">
                        <div className="w-1/2 flex justify-end pr-0.5 border-r border-slate-300">
                          {isNegative && (
                            <div
                              className="h-2.5 bg-red-600 rounded-l-xs"
                              style={{ width: `${barWidthPct}%` }}
                            />
                          )}
                        </div>
                        <div className="w-1/2 flex justify-start pl-0.5">
                          {isPositive && (
                            <div
                              className="h-2.5 bg-emerald-600 rounded-r-xs"
                              style={{ width: `${barWidthPct}%` }}
                            />
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center font-sans">
                      {withinGuardrail ? (
                        <span className="text-emerald-700 font-medium">
                          Within Bounds
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">
                          Exceeds Bounds
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-900">
                      ${(row.projectedIncrementalRevenue / 1e6).toFixed(2)}M
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-900">
                      {row.projectedRoi.toFixed(2)}x
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right font-semibold text-slate-900">
                      {row.projectedMroi.toFixed(2)}x
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Measurement Accountability & Experiment Tracker */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-slate-700 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900">
                Measurement Accountability &amp; Experiment Tracker
              </h2>
              <InfoTip term="Geo-Lift Holdout Test" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Every major budget shift requires a paired Geo-Lift or holdout validation plan tracked from Proposed through Validated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums text-slate-600">
              <span>Proposed: {statusCounts.Proposed}</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700">Approved: {statusCounts.Approved}</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-700">Live: {statusCounts.Live}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold">
                Validated: {statusCounts.Validated}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowAllScenariosExp((v) => !v)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {showAllScenariosExp ? 'Filter to Active Scenario' : 'Show All Scenarios'}
            </button>

            <button
              type="button"
              onClick={() => setShowAddExpForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Validation Test
            </button>
          </div>
        </div>

        {showAddExpForm && (
          <form
            onSubmit={handleCreateExperiment}
            className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs"
          >
            <div className="md:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Experiment Title
              </label>
              <input
                type="text"
                required
                value={newExpTitle}
                onChange={(e) => setNewExpTitle(e.target.value)}
                placeholder="e.g., 4-Week YouTube Upper-Funnel Geo-Lift"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Channel</label>
              <select
                value={newExpChannel}
                onChange={(e) => setNewExpChannel(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
              >
                {modelSummary.channels.map((c) => (
                  <option key={c.channel} value={c.channel}>
                    {c.channel}
                  </option>
                ))}
                <option value="Cross-Channel">Cross-Channel</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Duration (Weeks)
              </label>
              <input
                type="number"
                min={1}
                max={26}
                value={newExpWeeks}
                onChange={(e) => setNewExpWeeks(Number(e.target.value))}
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Methodology &amp; Target Shift
              </label>
              <input
                type="text"
                value={newExpMethodology}
                onChange={(e) => setNewExpMethodology(e.target.value)}
                placeholder="Matched-Market Geo-Lift Holdout"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">
                Target Spend Shift
              </label>
              <input
                type="text"
                value={newExpShift}
                onChange={(e) => setNewExpShift(e.target.value)}
                placeholder="+$840k YouTube expansion"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-medium text-slate-700 mb-1">
                Success Criterion
              </label>
              <input
                type="text"
                required
                value={newExpCriterion}
                onChange={(e) => setNewExpCriterion(e.target.value)}
                placeholder="Incremental iROAS ≥ 2.34x at 90% confidence"
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="px-3.5 py-1.5 font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
              >
                Save Test
              </button>
              <button
                type="button"
                onClick={() => setShowAddExpForm(false)}
                className="px-3 py-1.5 font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                <th className="py-3 pl-6 pr-3">Lifecycle Status</th>
                <th className="py-3 px-3">Validation Experiment &amp; Methodology</th>
                <th className="py-3 px-3">Channel &amp; Spend Shift</th>
                <th className="py-3 px-3">Success Criterion</th>
                <th className="py-3 pl-3 pr-6">Owner &amp; Decision Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleExperiments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No budget shifts in {activeScenario.id} require validation tests. Switch to an optimization scenario or add a custom experiment.
                  </td>
                </tr>
              ) : (
                visibleExperiments.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-6 pr-3 align-top">
                      <select
                        value={exp.status}
                        onChange={(e) =>
                          onUpdateExperiment(exp.id, {
                            status: e.target.value as ExperimentStatus,
                          })
                        }
                        aria-label={`Status for ${exp.title}`}
                        className={`px-2.5 py-1 text-xs font-semibold border rounded-md cursor-pointer ${getStatusBadgeClass(
                          exp.status
                        )}`}
                      >
                        {EXPERIMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-xs">
                      <div className="font-semibold text-slate-900">{exp.title}</div>
                      <div className="text-slate-500 mt-0.5">
                        {exp.methodology} ·{' '}
                        <span className="font-mono">{exp.durationWeeks}w</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-[200px]">
                      <div className="font-mono font-semibold text-slate-900">
                        {exp.channel}
                      </div>
                      <div className="text-slate-600 mt-0.5">{exp.targetSpendShift}</div>
                    </td>
                    <td className="py-3.5 px-3 align-top max-w-xs text-slate-700 leading-relaxed">
                      {exp.successCriterion}
                    </td>
                    <td className="py-3.5 pl-3 pr-6 align-top min-w-[230px] space-y-1.5">
                      <input
                        type="text"
                        value={exp.owner}
                        onChange={(e) =>
                          onUpdateExperiment(exp.id, { owner: e.target.value })
                        }
                        aria-label={`Owner for ${exp.title}`}
                        className="w-full px-2 py-1 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        value={exp.notes}
                        onChange={(e) =>
                          onUpdateExperiment(exp.id, { notes: e.target.value })
                        }
                        aria-label={`Impact tracking notes for ${exp.title}`}
                        placeholder="Log observed lift or launch date..."
                        className="w-full px-2 py-1 text-[11px] text-slate-600 bg-white border border-slate-200 rounded"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Human Sign-Off & Client Executive Memo Workflow */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start no-print">
        {/* Gemini Memo Draft & Editor */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Client Decision Brief (Gemini Draft &amp; Analyst Editor)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Synthesize exact scenario deltas, [-30%, +35%] guardrails, and Geo-Lift plans for <span className="font-mono">{activeScenario.id}</span>.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setEditorMode('preview')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    editorMode === 'preview'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('edit')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    editorMode === 'edit'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Edit Markdown
                </button>
              </div>

              <button
                type="button"
                onClick={() => onGenerateBrief(analystNotes)}
                disabled={isGeneratingBrief}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGeneratingBrief ? 'animate-spin' : ''}`}
                />
                {isGeneratingBrief
                  ? 'Drafting Brief...'
                  : briefDraft
                    ? 'Regenerate Draft'
                    : 'Draft Gemini Brief'}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="analyst-context-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Optional Analyst Guidance for Gemini
            </label>
            <input
              id="analyst-context-input"
              type="text"
              value={analystNotes}
              onChange={(e) => setAnalystNotes(e.target.value)}
              placeholder="e.g., Emphasize Q2 YouTube Geo-Lift test and protect Black Friday search budget..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900"
            />
          </div>

          {briefError && (
            <div className="flex items-start gap-2.5 p-3.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Gemini draft request failed</div>
                <div className="mt-0.5">{briefError}</div>
              </div>
            </div>
          )}

          {isGeneratingBrief ? (
            <div className="space-y-3 py-4">
              <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-11/12 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-4/5 animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-1/2 mt-4 animate-pulse" />
              <div className="h-3 bg-slate-100 rounded w-full animate-pulse" />
            </div>
          ) : !briefDraft ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 space-y-3">
              <FileDown className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-medium text-slate-900">
                No executive brief drafted for {activeScenario.id}
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click &ldquo;Draft Gemini Brief&rdquo; to synthesize exact scenario deltas, 90% credible intervals, and validation experiments into an editable client memo.
              </p>
              <button
                type="button"
                onClick={() => onGenerateBrief(analystNotes)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Draft Gemini Brief
              </button>
            </div>
          ) : editorMode === 'edit' ? (
            <textarea
              value={briefDraft}
              onChange={(e) => onChangeBriefDraft(e.target.value)}
              rows={14}
              aria-label="Edit client decision brief Markdown"
              className="w-full p-4 text-xs font-mono leading-relaxed text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900"
            />
          ) : (
            <div className="p-5 border border-slate-200 rounded-lg bg-slate-50/40">
              <MarkdownView content={briefDraft} />
            </div>
          )}
        </div>

        {/* Human Sign-Off Gate */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="pb-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              Human Analyst Sign-Off Gate
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Client export remains locked until a Spark Foundry analyst verifies the math, experiments, and recommendation.
            </p>
          </div>

          <div>
            <label
              htmlFor="analyst-name-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Reviewing Analyst Name &amp; Title
            </label>
            <input
              id="analyst-name-input"
              type="text"
              value={analystName}
              onChange={(e) => onChangeAnalystName(e.target.value)}
              placeholder="e.g., Jordan Vance, Associate Director MMM"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900"
            />
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Selected Scenario</span>
              <span className="font-mono font-semibold text-slate-900">
                {activeScenario.id}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Projected Spend</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                ${(activeScenario.totalSpend / 1e6).toFixed(2)}M
              </span>
            </div>
            <div className="flex justify-between">
              <span>Projected Lift</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-700">
                +${(activeScenario.revenueLiftVsBaseline / 1e6).toFixed(2)}M (+
                {activeScenario.revenueLiftPct.toFixed(2)}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span>Blended ROI</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {activeScenario.blendedRoi.toFixed(2)}x
              </span>
            </div>
            <div className="flex justify-between">
              <span>Linked Geo-Lift Tests</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {scenarioExperiments.length} plans
              </span>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              checked={isSignedOff}
              disabled={!briefDraft.trim() || !analystName.trim()}
              onChange={(e) => onToggleSignOff(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-emerald-700 cursor-pointer disabled:opacity-40"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              I confirm all deterministic figures, 90% credible intervals, validation plans, and edited recommendations are accurate for {modelSummary.clientName}.
            </span>
          </label>

          {isSignedOff ? (
            <div className="flex items-center gap-2 p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
              <span>
                Signed off by {analystName}
                {signedOffAt
                  ? ` at ${new Date(signedOffAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : ''}
              </span>
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              {!briefDraft.trim()
                ? 'Draft the Gemini memo first, or click Approve & Export once drafted.'
                : 'Check the verification box or click Approve & Export Client Decision Brief.'}
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleApproveAndExportBrief}
              disabled={!briefDraft.trim() || !analystName.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Approve &amp; Export Client Decision Brief (.md)
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!isSignedOff || !briefDraft.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Export Executive PDF
            </button>
          </div>
        </div>
      </div>

      {/* Print-Only Clean Executive Memo Sheet for PDF Export */}
      <div className="hidden print-only space-y-6">
        <div className="border-b border-slate-300 pb-4">
          <div className="text-xs text-slate-500">
            {modelSummary.agencyName} · Marketing Mix Modeling Client Decision Brief
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {modelSummary.clientName} — {activeScenario.label}
          </h1>
          <div className="text-xs text-slate-600 mt-1 font-mono">
            Approved by {analystName} ·{' '}
            {signedOffAt
              ? new Date(signedOffAt).toLocaleString()
              : new Date().toLocaleString()}{' '}
            · R² {modelSummary.rSquared.toFixed(3)} · MAPE{' '}
            {(modelSummary.mape * 100).toFixed(1)}% · wMAPE{' '}
            {(modelSummary.wMape * 100).toFixed(1)}%
          </div>
        </div>

        <MarkdownView content={briefDraft} />

        <div className="pt-4 border-t border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            Deterministic Channel Allocation Summary
          </h2>
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600">
                <th className="py-2">Channel</th>
                <th className="py-2 text-right">Baseline</th>
                <th className="py-2 text-right">Recommended</th>
                <th className="py-2 text-right">Delta</th>
                <th className="py-2 text-right">Incr. Rev</th>
                <th className="py-2 text-right">ROI</th>
                <th className="py-2 text-right">mROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeScenario.allocations.map((row) => (
                <tr key={row.channel}>
                  <td className="py-2 font-sans font-semibold">{row.channel}</td>
                  <td className="py-2 text-right">
                    ${(row.baselineSpend / 1e6).toFixed(2)}M
                  </td>
                  <td className="py-2 text-right">
                    ${(row.recommendedSpend / 1e6).toFixed(2)}M
                  </td>
                  <td className="py-2 text-right">
                    {row.spendDelta > 0 ? '+' : ''}
                    ${Math.round(row.spendDelta / 1000)}k
                  </td>
                  <td className="py-2 text-right">
                    ${(row.projectedIncrementalRevenue / 1e6).toFixed(2)}M
                  </td>
                  <td className="py-2 text-right">{row.projectedRoi.toFixed(2)}x</td>
                  <td className="py-2 text-right">{row.projectedMroi.toFixed(2)}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {scenarioExperiments.length > 0 && (
          <div className="pt-4 border-t border-slate-200">
            <h2 className="text-base font-semibold text-slate-900 mb-2">
              Validation Experiment Accountability Plan
            </h2>
            <ul className="space-y-1 text-xs text-slate-700">
              {scenarioExperiments.map((exp) => (
                <li key={exp.id}>
                  <strong>[{exp.status}] {exp.title}</strong> ({exp.channel}, {exp.durationWeeks}w) — {exp.successCriterion}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 text-[10px] font-mono text-slate-600 space-y-1">
          <div>
            QA Provenance · Compliance {provenanceManifest.schemaCompliancePct.toFixed(1)}% · Fixes: {provenanceManifest.activeFixIds.join(', ')}
          </div>
          <div>Raw SHA-256: {provenanceManifest.rawSha256}</div>
          <div>Clean SHA-256: {provenanceManifest.cleanSha256}</div>
        </div>
      </div>
    </div>
  );
};
