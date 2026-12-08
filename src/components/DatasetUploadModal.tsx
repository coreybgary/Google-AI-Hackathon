import React, { useState } from 'react';
import {
  Upload,
  RotateCcw,
  X,
  Download,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { TrackBDataset, ValidationExperiment } from '../types/meridian';
import {
  parseUploadedBudgetScenariosJson,
  parseUploadedModelSummaryJson,
} from '../engine/csvParsers';
import {
  buildCsvUploadTemplate,
  synthesizeMmmDataset,
} from '../engine/mmmSynthesizer';

interface DatasetUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  dataset: TrackBDataset;
  onUpdateDataset: (
    updated: TrackBDataset,
    nextExperiments?: ValidationExperiment[]
  ) => void;
  onResetDefaults: () => void;
}

type FileSlot =
  | 'rawFeed'
  | 'cleanFeed'
  | 'modelSummary'
  | 'responseCurves'
  | 'budgetScenarios';

function inferClientNameFromFilename(filename: string): string {
  const base = filename
    .replace(/\.(csv|json)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(mmm|weekly|media|feed|raw|clean|data|export)\b/gi, '')
    .trim();
  if (!base) return 'New Client MMM';
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
}

function classifyUploadedFile(
  filename: string,
  text: string
): FileSlot {
  const lowerName = filename.toLowerCase();
  const trimmed = text.trim();

  if (lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed) || (parsed && Array.isArray(parsed.scenarios))) {
      return 'budgetScenarios';
    }
    if (parsed && Array.isArray(parsed.channels)) {
      return 'modelSummary';
    }
    throw new Error(`Unrecognized JSON structure in ${filename}.`);
  }

  const firstLine = trimmed.split(/\r?\n/)[0]?.toLowerCase() ?? '';
  if (firstLine.includes('mroi') || firstLine.includes('spend_multiplier')) {
    return 'responseCurves';
  }
  if (
    lowerName.includes('clean') ||
    lowerName.includes('reference') ||
    (!firstLine.includes('spend_unit') && !lowerName.includes('raw'))
  ) {
    // Check if it looks like an already-clean feed without raw unit/drift markers
    if (lowerName.includes('clean')) return 'cleanFeed';
  }
  if (
    firstLine.includes('week') ||
    firstLine.includes('date') ||
    firstLine.includes('period')
  ) {
    return 'rawFeed';
  }
  throw new Error(
    `Could not detect schema for ${filename}. Expected weekly media columns (week_start, channel, spend) or response curve columns (mroi, spend_multiplier).`
  );
}

export const DatasetUploadModal: React.FC<DatasetUploadModalProps> = ({
  isOpen,
  onClose,
  dataset,
  onUpdateDataset,
  onResetDefaults,
}) => {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [clientNameInput, setClientNameInput] = useState('New Client Brand');
  const [isDragging, setIsDragging] = useState(false);

  if (!isOpen) return null;

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSynthesizeNewMmmFromFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      const effectiveClient =
        clientNameInput.trim() && clientNameInput.trim() !== 'New Client Brand'
          ? clientNameInput.trim()
          : inferClientNameFromFilename(file.name);

      const feedKind: 'raw' | 'clean' = lower.includes('clean') ? 'clean' : 'raw';
      const { dataset: synthesized, experiments } = synthesizeMmmDataset(text, {
        clientName: effectiveClient,
        fileName: file.name,
        feedKind,
      });

      onUpdateDataset(synthesized, experiments);
      setUploadSuccess(
        `Generated complete MMM for ${synthesized.modelSummary.clientName}: ${synthesized.modelSummary.channels.length} channels (${synthesized.modelSummary.modelingWindow}), Hill curves, 4 budget scenarios, and ${experiments.length} Geo-Lift test plans.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to synthesize MMM from CSV.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSynthesizeFromActiveRaw = () => {
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const effectiveClient =
        clientNameInput.trim() || dataset.modelSummary.clientName || 'Custom Client MMM';
      const { dataset: synthesized, experiments } = synthesizeMmmDataset(
        dataset.rawFeedCsv,
        {
          clientName: effectiveClient,
          fileName: dataset.sourceLabels.rawFeed.replace(' (Uploaded)', ''),
          feedKind: 'raw',
        }
      );
      onUpdateDataset(synthesized, experiments);
      setUploadSuccess(
        `Re-calibrated Meridian model, Hill curves, 4 scenarios, and ${experiments.length} Geo-Lift plans from active weekly media feed for ${synthesized.modelSummary.clientName}.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to synthesize MMM from active CSV.'
      );
    }
  };

  const processBatchFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    setUploadSuccess(null);

    try {
      const next = { ...dataset, sourceLabels: { ...dataset.sourceLabels } };
      const updatedSlots: string[] = [];
      let uploadedRawText: string | null = null;
      let uploadedRawName: string | null = null;
      let hasModelOrCurves = false;

      for (const file of files) {
        const text = await file.text();
        const slot = classifyUploadedFile(file.name, text);

        if (slot === 'rawFeed') {
          next.rawFeedCsv = text;
          next.sourceLabels.rawFeed = `${file.name} (Uploaded)`;
          uploadedRawText = text;
          uploadedRawName = file.name;
          updatedSlots.push('Raw Media Feed');
        } else if (slot === 'cleanFeed') {
          next.cleanFeedCsv = text;
          next.sourceLabels.cleanFeed = `${file.name} (Uploaded)`;
          updatedSlots.push('Clean Input CSV');
        } else if (slot === 'modelSummary') {
          next.modelSummary = parseUploadedModelSummaryJson(text);
          next.sourceLabels.modelSummary = `${file.name} (Uploaded)`;
          hasModelOrCurves = true;
          updatedSlots.push('Model Summary JSON');
        } else if (slot === 'responseCurves') {
          next.responseCurvesCsv = text;
          next.sourceLabels.responseCurves = `${file.name} (Uploaded)`;
          hasModelOrCurves = true;
          updatedSlots.push('Response Curves CSV');
        } else if (slot === 'budgetScenarios') {
          next.budgetScenarios = parseUploadedBudgetScenariosJson(text);
          next.sourceLabels.budgetScenarios = `${file.name} (Uploaded)`;
          hasModelOrCurves = true;
          updatedSlots.push('Budget Scenarios JSON');
        }
      }

      // If user dropped a new weekly media CSV without matching pre-built model files,
      // automatically synthesize a coherent full MMM model & scenarios so all 3 tabs work seamlessly.
      if (uploadedRawText && uploadedRawName && !hasModelOrCurves && files.length === 1) {
        const effectiveClient =
          clientNameInput.trim() && clientNameInput.trim() !== 'New Client Brand'
            ? clientNameInput.trim()
            : inferClientNameFromFilename(uploadedRawName);
        const { dataset: synthesized, experiments } = synthesizeMmmDataset(
          uploadedRawText,
          {
            clientName: effectiveClient,
            fileName: uploadedRawName,
            feedKind: 'raw',
          }
        );
        onUpdateDataset(synthesized, experiments);
        setUploadSuccess(
          `Loaded ${uploadedRawName} and synthesized full MMM for ${synthesized.modelSummary.clientName} (${synthesized.modelSummary.channels.length} channels).`
        );
        return;
      }

      onUpdateDataset(next);
      setUploadSuccess(
        `Loaded ${files.length} file${files.length > 1 ? 's' : ''}: ${updatedSlots.join(', ')}.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to parse one or more uploaded files.'
      );
    }
  };

  const handleFileChange = async (
    slot: FileSlot,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const text = await file.text();
      const next = { ...dataset, sourceLabels: { ...dataset.sourceLabels } };

      if (slot === 'rawFeed') {
        const lower = text.toLowerCase();
        if (
          (!lower.includes('week') && !lower.includes('date') && !lower.includes('period')) ||
          (!lower.includes('spend') && !lower.includes('cost'))
        ) {
          throw new Error('Raw feed CSV must include a date/week column and a spend/cost column.');
        }
        next.rawFeedCsv = text;
        next.sourceLabels.rawFeed = `${file.name} (Uploaded)`;
      } else if (slot === 'cleanFeed') {
        next.cleanFeedCsv = text;
        next.sourceLabels.cleanFeed = `${file.name} (Uploaded)`;
      } else if (slot === 'modelSummary') {
        next.modelSummary = parseUploadedModelSummaryJson(text);
        next.sourceLabels.modelSummary = `${file.name} (Uploaded)`;
      } else if (slot === 'responseCurves') {
        if (!text.toLowerCase().includes('mroi')) {
          throw new Error('Response curves CSV must include channel, spend, roi, and mroi columns.');
        }
        next.responseCurvesCsv = text;
        next.sourceLabels.responseCurves = `${file.name} (Uploaded)`;
      } else if (slot === 'budgetScenarios') {
        next.budgetScenarios = parseUploadedBudgetScenariosJson(text);
        next.sourceLabels.budgetScenarios = `${file.name} (Uploaded)`;
      }

      onUpdateDataset(next);
      setUploadSuccess(`Loaded ${file.name} and recomputed deterministic state.`);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to parse uploaded file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  const slots: {
    key: FileSlot;
    filename: string;
    accept: string;
    label: string;
    activeSource: string;
    onDownload: () => void;
  }[] = [
    {
      key: 'rawFeed',
      filename: 'mmm_weekly_media_feed_raw.csv',
      accept: '.csv',
      label: 'Raw Weekly Media Feed (CSV)',
      activeSource: dataset.sourceLabels.rawFeed,
      onDownload: () =>
        downloadFile('mmm_weekly_media_feed_raw.csv', dataset.rawFeedCsv, 'text/csv'),
    },
    {
      key: 'cleanFeed',
      filename: 'meridian_input_weekly_clean.csv',
      accept: '.csv',
      label: 'Reference Clean Meridian Input (CSV)',
      activeSource: dataset.sourceLabels.cleanFeed,
      onDownload: () =>
        downloadFile('meridian_input_weekly_clean.csv', dataset.cleanFeedCsv, 'text/csv'),
    },
    {
      key: 'modelSummary',
      filename: 'meridian_model_summary_metrics.json',
      accept: '.json',
      label: 'Meridian Model Summary Metrics (JSON)',
      activeSource: dataset.sourceLabels.modelSummary,
      onDownload: () =>
        downloadFile(
          'meridian_model_summary_metrics.json',
          JSON.stringify(dataset.modelSummary, null, 2),
          'application/json'
        ),
    },
    {
      key: 'responseCurves',
      filename: 'meridian_response_curves.csv',
      accept: '.csv',
      label: 'Hill Saturation Response Curves (CSV)',
      activeSource: dataset.sourceLabels.responseCurves,
      onDownload: () =>
        downloadFile('meridian_response_curves.csv', dataset.responseCurvesCsv, 'text/csv'),
    },
    {
      key: 'budgetScenarios',
      filename: 'meridian_budget_scenarios.json',
      accept: '.json',
      label: 'Budget Optimization Scenarios (JSON)',
      activeSource: dataset.sourceLabels.budgetScenarios,
      onDownload: () =>
        downloadFile(
          'meridian_budget_scenarios.json',
          JSON.stringify(dataset.budgetScenarios, null, 2),
          'application/json'
        ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dataset-modal-title"
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="dataset-modal-title" className="text-base font-semibold text-slate-900">
              MMM Dataset &amp; New Model Generator
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active client: <span className="font-semibold text-slate-700">{dataset.modelSummary.clientName}</span> ({dataset.modelSummary.channels.length} channels · {dataset.modelSummary.modelingWindow}). Upload new CSV/JSON files or synthesize a brand-new MMM from any weekly media CSV.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-slate-900"
            aria-label="Close dataset manager"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {uploadError && (
            <div className="flex items-center gap-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
          {uploadSuccess && (
            <div className="flex items-center gap-2 p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          {/* Option A: Generate a brand-new MMM from a single CSV */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Generate New MMM from Weekly Media CSV
                  </div>
                  <p className="text-xs text-slate-600">
                    Have a new client CSV without Meridian JSONs? Upload it here to auto-run QA, calibrate Hill saturation curves, and build all 4 optimization scenarios.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    'mmm_weekly_media_template.csv',
                    buildCsvUploadTemplate(),
                    'text/csv'
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap self-start sm:self-center"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                CSV Template
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 pt-1">
              <div className="flex-1">
                <label
                  htmlFor="new-mmm-client-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Client / Brand Name for Generated MMM
                </label>
                <input
                  id="new-mmm-client-name"
                  type="text"
                  value={clientNameInput}
                  onChange={(e) => setClientNameInput(e.target.value)}
                  placeholder="e.g., Summit Gear Co."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-2 focus:outline-slate-900"
                />
              </div>

              <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                Upload CSV &amp; Generate New MMM
                <input
                  type="file"
                  accept=".csv"
                  className="sr-only"
                  onChange={handleSynthesizeNewMmmFromFile}
                />
              </label>

              <button
                type="button"
                onClick={handleSynthesizeFromActiveRaw}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                title="Re-run calibration using the currently loaded Raw Feed CSV"
              >
                Calibrate Active Feed
              </button>
            </div>
          </div>

          {/* Option B: Drag & Drop Multi-File Batch Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                void processBatchFiles(e.dataTransfer.files);
              }
            }}
            className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 border border-dashed rounded-lg transition-colors ${
              isDragging
                ? 'border-emerald-600 bg-emerald-50/60'
                : 'border-slate-300 bg-white'
            }`}
          >
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                Multi-File Dropzone:
              </span>{' '}
              Drop 1–5 Meridian files (<span className="font-mono">.csv, .json</span>) together to auto-match slots. Dropping a single weekly CSV automatically synthesizes a full MMM.
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              Select Multiple Files
              <input
                type="file"
                accept=".csv,.json"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void processBatchFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>

          {/* Individual File Slots */}
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {slots.map((slot) => (
              <div
                key={slot.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">{slot.label}</div>
                  <div className="text-xs text-slate-500 font-mono truncate mt-0.5">
                    Active: {slot.activeSource}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={slot.onDownload}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    Replace
                    <input
                      type="file"
                      accept={slot.accept}
                      className="sr-only"
                      onChange={(e) => handleFileChange(slot.key, e)}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              setUploadError(null);
              setUploadSuccess('Restored built-in NorthPeak Track B default dataset.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to NorthPeak Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
