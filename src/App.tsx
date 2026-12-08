import React, { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  DEFAULT_VALIDATION_EXPERIMENTS,
  getDefaultTrackBDataset,
} from './data/trackBDefaults';
import { parseResponseCurvesCsv } from './engine/csvParsers';
import { runDeterministicFeedQA } from './engine/qaEngine';
import {
  ExecutiveReadoutPayload,
  ScenarioId,
  TrackBDataset,
  ValidationExperiment,
} from './types/meridian';
import { DatasetUploadModal } from './components/DatasetUploadModal';
import { GlossaryModal } from './components/GlossaryModal';
import { TrustScorecardHeader } from './components/TrustScorecardHeader';
import { Tab1FeedQAGate } from './components/Tab1FeedQAGate';
import { Tab2ReadoutExplorer } from './components/Tab2ReadoutExplorer';
import { Tab3BudgetSimulator } from './components/Tab3BudgetSimulator';

type ActiveTab = 'qa' | 'readout' | 'simulator';

export default function App() {
  const [dataset, setDataset] = useState<TrackBDataset>(() =>
    getDefaultTrackBDataset()
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('qa');
  const [isDatasetModalOpen, setIsDatasetModalOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);

  // Tab 1: Deterministic QA & Human-in-the-Loop Gate state
  const initialReport = useMemo(
    () => runDeterministicFeedQA(dataset.rawFeedCsv),
    [dataset.rawFeedCsv]
  );

  const [selectedFixIds, setSelectedFixIds] = useState<Set<string>>(() => {
    return new Set(
      initialReport.findings
        .filter((f) => f.autoFixable && f.defaultChecked)
        .map((f) => f.id)
    );
  });

  const qaReport = useMemo(
    () =>
      runDeterministicFeedQA(
        dataset.rawFeedCsv,
        selectedFixIds,
        dataset.cleanFeedCsv
      ),
    [dataset.rawFeedCsv, selectedFixIds, dataset.cleanFeedCsv]
  );

  const [isFeedLocked, setIsFeedLocked] = useState(false);
  const [lockedAt, setLockedAt] = useState<string | null>(null);
  const [gateNotice, setGateNotice] = useState<string | null>(null);

  // Tab 2: Response curves, Two-Box AI Governance Readout & Cross-Measurement Translator state
  const responseCurvePoints = useMemo(
    () => parseResponseCurvesCsv(dataset.responseCurvesCsv),
    [dataset.responseCurvesCsv]
  );
  const [executiveReadout, setExecutiveReadout] =
    useState<ExecutiveReadoutPayload | null>(null);
  const [isGeneratingReadout, setIsGeneratingReadout] = useState(false);
  const [readoutError, setReadoutError] = useState<string | null>(null);

  const [crossMeasurementExplanation, setCrossMeasurementExplanation] =
    useState<string | null>(null);
  const [crossMeasurementGeneratedAt, setCrossMeasurementGeneratedAt] =
    useState<string | null>(null);
  const [isGeneratingCrossMeasurement, setIsGeneratingCrossMeasurement] =
    useState(false);
  const [crossMeasurementError, setCrossMeasurementError] = useState<
    string | null
  >(null);

  // Tab 3: Budget Scenario Simulator, Accountability Tracker & Client Sign-Off state
  const [selectedScenarioId, setSelectedScenarioId] = useState<ScenarioId>(
    'Fixed_Budget_Optimal'
  );
  const [experiments, setExperiments] = useState<ValidationExperiment[]>(() =>
    DEFAULT_VALIDATION_EXPERIMENTS
  );
  const [briefDraftByScenario, setBriefDraftByScenario] = useState<
    Record<string, string>
  >({});
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [analystName, setAnalystName] = useState('Spark Foundry Analytics Lead');
  const [isSignedOff, setIsSignedOff] = useState(false);
  const [signedOffAt, setSignedOffAt] = useState<string | null>(null);

  const activeScenario = useMemo(
    () =>
      dataset.budgetScenarios.find((s) => s.id === selectedScenarioId) ??
      dataset.budgetScenarios[0],
    [dataset.budgetScenarios, selectedScenarioId]
  );

  const handleUpdateDataset = (
    next: TrackBDataset,
    nextExperiments?: ValidationExperiment[]
  ) => {
    setDataset(next);
    const nextReport = runDeterministicFeedQA(
      next.rawFeedCsv,
      undefined,
      next.cleanFeedCsv
    );
    setSelectedFixIds(
      new Set(
        nextReport.findings
          .filter((f) => f.autoFixable && f.defaultChecked)
          .map((f) => f.id)
      )
    );
    if (nextExperiments) {
      setExperiments(nextExperiments);
    }
    if (
      next.budgetScenarios.length > 0 &&
      !next.budgetScenarios.some((s) => s.id === selectedScenarioId)
    ) {
      setSelectedScenarioId(next.budgetScenarios[0].id);
    }
    setIsFeedLocked(false);
    setLockedAt(null);
    setActiveTab('qa');
    setExecutiveReadout(null);
    setReadoutError(null);
    setCrossMeasurementExplanation(null);
    setCrossMeasurementGeneratedAt(null);
    setCrossMeasurementError(null);
    setBriefDraftByScenario({});
    setIsSignedOff(false);
    setSignedOffAt(null);
  };

  const handleResetDefaults = () => {
    setExperiments(DEFAULT_VALIDATION_EXPERIMENTS);
    handleUpdateDataset(getDefaultTrackBDataset());
  };

  const handleToggleFix = (id: string) => {
    setSelectedFixIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFixes = () => {
    const autoIds = qaReport.findings
      .filter((f) => f.autoFixable)
      .map((f) => f.id);
    const allSelected = autoIds.every((id) => selectedFixIds.has(id));
    if (allSelected) {
      setSelectedFixIds(new Set());
    } else {
      setSelectedFixIds(new Set(autoIds));
    }
  };

  const handleApproveAndLock = () => {
    setIsFeedLocked(true);
    setLockedAt(new Date().toISOString());
    setGateNotice(null);
    setActiveTab('readout');
  };

  const handleUnlockForEdits = () => {
    setIsFeedLocked(false);
    setLockedAt(null);
    setIsSignedOff(false);
    setSignedOffAt(null);
  };

  const handleTabSelect = (tab: ActiveTab) => {
    if (tab !== 'qa' && !isFeedLocked) {
      setGateNotice(
        'Approve and lock the cleaned Meridian feed in Tab 1 before accessing model readouts and budget simulations.'
      );
      setActiveTab('qa');
      return;
    }
    setGateNotice(null);
    setActiveTab(tab);
  };

  const handleGenerateReadout = async () => {
    setIsGeneratingReadout(true);
    setReadoutError(null);
    try {
      const res = await fetch('/api/gemini/executive-readout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelSummary: dataset.modelSummary,
          qaSummary: {
            cleanRowCount: qaReport.cleanRowCount,
            canonicalTargetRows: qaReport.canonicalTargetRows,
            schemaCompliancePct: Number(qaReport.schemaCompliancePct.toFixed(1)),
            cleanTotalSpend: qaReport.cleanTotalSpend,
            lockedAt,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate executive readout.');
      }
      setExecutiveReadout({
        boxA_verifiedFindings: data.boxA_verifiedFindings,
        boxB_blindspotsAndHypotheses: data.boxB_blindspotsAndHypotheses,
        generatedAt: data.generatedAt,
      });
    } catch (err) {
      setReadoutError(
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      setIsGeneratingReadout(false);
    }
  };

  const handleGenerateCrossMeasurement = async () => {
    setIsGeneratingCrossMeasurement(true);
    setCrossMeasurementError(null);
    try {
      const res = await fetch('/api/gemini/cross-measurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modelSummary: dataset.modelSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Failed to generate cross-measurement reconciliation.'
        );
      }
      setCrossMeasurementExplanation(data.explanationMarkdown);
      setCrossMeasurementGeneratedAt(data.generatedAt);
    } catch (err) {
      setCrossMeasurementError(
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      setIsGeneratingCrossMeasurement(false);
    }
  };

  const handleGenerateBrief = async (analystNotes: string) => {
    const scenario = activeScenario;
    if (!scenario) return;

    setIsGeneratingBrief(true);
    setBriefError(null);
    setIsSignedOff(false);
    setSignedOffAt(null);
    try {
      const linkedExperiments = experiments.filter(
        (e) => e.scenarioId === scenario.id
      );
      const res = await fetch('/api/gemini/budget-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario,
          modelSummary: dataset.modelSummary,
          experiments: linkedExperiments,
          analystContext: analystNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to draft budget memo.');
      }
      setBriefDraftByScenario((prev) => ({
        ...prev,
        [scenario.id]: data.recommendationMarkdown,
      }));
    } catch (err) {
      setBriefError(
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const currentBriefDraft = briefDraftByScenario[selectedScenarioId] ?? '';

  const handleChangeBriefDraft = (next: string) => {
    setBriefDraftByScenario((prev) => ({
      ...prev,
      [selectedScenarioId]: next,
    }));
    if (isSignedOff) {
      setIsSignedOff(false);
      setSignedOffAt(null);
    }
  };

  const handleToggleSignOff = (approved: boolean) => {
    setIsSignedOff(approved);
    setSignedOffAt(approved ? new Date().toISOString() : null);
  };

  const handleUpdateExperiment = (
    id: string,
    patch: Partial<Pick<ValidationExperiment, 'status' | 'owner' | 'notes'>>
  ) => {
    setExperiments((prev) =>
      prev.map((exp) => (exp.id === id ? { ...exp, ...patch } : exp))
    );
  };

  const handleAddExperiment = (experiment: ValidationExperiment) => {
    setExperiments((prev) => [experiment, ...prev]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-[1380px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('qa');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            NorthPeak Meridian Autopilot
          </a>

          {/* Zone 2: Single-line Tab Links */}
          <nav
            className="flex items-center gap-6 text-sm font-medium overflow-x-auto"
            aria-label="Workflow stages"
          >
            <button
              type="button"
              onClick={() => handleTabSelect('qa')}
              className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'qa'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              1. Multi-Partner Feed QA
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect('readout')}
              className={`inline-flex items-center gap-1.5 py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'readout'
                  ? 'border-slate-900 text-slate-900'
                  : isFeedLocked
                    ? 'border-transparent text-slate-500 hover:text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {!isFeedLocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
              2. Explainable Readout
            </button>

            <button
              type="button"
              onClick={() => handleTabSelect('simulator')}
              className={`inline-flex items-center gap-1.5 py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'simulator'
                  ? 'border-slate-900 text-slate-900'
                  : isFeedLocked
                    ? 'border-transparent text-slate-500 hover:text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {!isFeedLocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
              3. Decision &amp; Experiments
            </button>

            <button
              type="button"
              onClick={() => setIsGlossaryOpen(true)}
              className="py-5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Definitions
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsDatasetModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Dataset Files
            </button>
          </div>
        </div>
      </header>

      {/* Persistent 5-Dimension MMM Trust Scorecard */}
      <TrustScorecardHeader
        isFeedLocked={isFeedLocked}
        qaReport={qaReport}
        modelSummary={dataset.modelSummary}
        activeScenario={activeScenario}
        experiments={experiments}
      />

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1380px] mx-auto px-6 py-8">
        {gateNotice && (
          <div className="mb-6 flex items-center justify-between gap-4 px-4 py-3 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg no-print">
            <span>{gateNotice}</span>
            <button
              type="button"
              onClick={() => setGateNotice(null)}
              className="text-amber-800 hover:underline whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'qa' && (
          <Tab1FeedQAGate
            report={qaReport}
            selectedFixIds={selectedFixIds}
            onToggleFix={handleToggleFix}
            onSelectAllFixes={handleSelectAllFixes}
            isFeedLocked={isFeedLocked}
            lockedAt={lockedAt}
            onApproveAndLock={handleApproveAndLock}
            onUnlockForEdits={handleUnlockForEdits}
            rawSourceLabel={dataset.sourceLabels.rawFeed}
          />
        )}

        {activeTab === 'readout' && isFeedLocked && (
          <Tab2ReadoutExplorer
            modelSummary={dataset.modelSummary}
            curvePoints={responseCurvePoints}
            executiveReadout={executiveReadout}
            isGeneratingReadout={isGeneratingReadout}
            readoutError={readoutError}
            onGenerateReadout={handleGenerateReadout}
            crossMeasurementExplanation={crossMeasurementExplanation}
            crossMeasurementGeneratedAt={crossMeasurementGeneratedAt}
            isGeneratingCrossMeasurement={isGeneratingCrossMeasurement}
            crossMeasurementError={crossMeasurementError}
            onGenerateCrossMeasurement={handleGenerateCrossMeasurement}
            onProceedToSimulator={() => setActiveTab('simulator')}
          />
        )}

        {activeTab === 'simulator' && isFeedLocked && (
          <Tab3BudgetSimulator
            scenarios={dataset.budgetScenarios}
            selectedScenarioId={selectedScenarioId}
            onSelectScenario={(id) => {
              setSelectedScenarioId(id);
              setIsSignedOff(false);
              setSignedOffAt(null);
            }}
            modelSummary={dataset.modelSummary}
            briefDraft={currentBriefDraft}
            onChangeBriefDraft={handleChangeBriefDraft}
            isGeneratingBrief={isGeneratingBrief}
            briefError={briefError}
            onGenerateBrief={handleGenerateBrief}
            isSignedOff={isSignedOff}
            analystName={analystName}
            onChangeAnalystName={setAnalystName}
            signedOffAt={signedOffAt}
            onToggleSignOff={handleToggleSignOff}
            provenanceManifest={qaReport.provenanceManifest}
            experiments={experiments}
            onUpdateExperiment={handleUpdateExperiment}
            onAddExperiment={handleAddExperiment}
          />
        )}
      </main>

      <DatasetUploadModal
        isOpen={isDatasetModalOpen}
        onClose={() => setIsDatasetModalOpen(false)}
        dataset={dataset}
        onUpdateDataset={handleUpdateDataset}
        onResetDefaults={handleResetDefaults}
      />

      <GlossaryModal
        isOpen={isGlossaryOpen}
        onClose={() => setIsGlossaryOpen(false)}
      />
    </div>
  );
}
