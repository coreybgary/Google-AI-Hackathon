import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import {
  AuditFinding,
  AuditSeverity,
  QAAuditReport,
} from '../types/meridian';
import { cleanRowsToCsv } from '../engine/qaEngine';
import { InfoTip } from './InfoTip';
import { ChromeDinoQA } from './ChromeDinoQA';

interface Tab1FeedQAGateProps {
  report: QAAuditReport;
  selectedFixIds: Set<string>;
  onToggleFix: (id: string) => void;
  onSelectAllFixes: () => void;
  isFeedLocked: boolean;
  lockedAt: string | null;
  onApproveAndLock: () => void;
  onUnlockForEdits: () => void;
  rawSourceLabel: string;
}

type SeverityFilter = 'all' | AuditSeverity;

export const Tab1FeedQAGate: React.FC<Tab1FeedQAGateProps> = ({
  report,
  selectedFixIds,
  onToggleFix,
  onSelectAllFixes,
  isFeedLocked,
  lockedAt,
  onApproveAndLock,
  onUnlockForEdits,
  rawSourceLabel,
}) => {
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [partnerFilter, setPartnerFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCleanPreview, setShowCleanPreview] = useState(false);

  const availablePartners = useMemo(() => {
    const set = new Set<string>();
    for (const f of report.findings) {
      for (const p of f.sourcePartners ?? []) {
        set.add(p);
      }
    }
    return Array.from(set).sort();
  }, [report.findings]);

  const filteredFindings = useMemo(() => {
    return report.findings.filter((f) => {
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (
        partnerFilter !== 'all' &&
        !(f.sourcePartners ?? []).includes(partnerFilter)
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          f.title.toLowerCase().includes(q) ||
          f.affectedChannel.toLowerCase().includes(q) ||
          f.observedValue.toLowerCase().includes(q) ||
          (f.sourcePartners ?? []).some((p) => p.toLowerCase().includes(q)) ||
          f.affectedWeeks.some((w) => w.includes(q))
        );
      }
      return true;
    });
  }, [report.findings, severityFilter, partnerFilter, searchQuery]);

  const repairedPreviewRows = useMemo(() => {
    const repaired = report.cleanRows.filter(
      (r) => r.imputed || (r.repairedBy && r.repairedBy.length > 0)
    );
    return repaired.slice(0, 14);
  }, [report.cleanRows]);

  const autoFixableFindings = report.findings.filter((f) => f.autoFixable);
  const selectedFixCount = autoFixableFindings.filter((f) =>
    selectedFixIds.has(f.id)
  ).length;
  const allFixesChecked = selectedFixCount === autoFixableFindings.length;

  const handleDownloadCleanCsv = () => {
    const csv = cleanRowsToCsv(report.cleanRows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meridian_input_weekly_clean_repaired.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadManifest = () => {
    const json = JSON.stringify(
      {
        ...report.provenanceManifest,
        lockedAt,
        rawSourceLabel,
        cadenceSummary: report.cadenceSummary,
        maxPairwiseR: Number(report.maxPairwiseR.toFixed(4)),
        financeTieOut: report.financeTieOut,
      },
      null,
      2
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meridian_qa_provenance_manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderSeverityLabel = (finding: AuditFinding) => {
    if (finding.severity === 'critical') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
          <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
          Critical
        </span>
      );
    }
    if (finding.severity === 'high') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          High
        </span>
      );
    }
    if (finding.severity === 'medium') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
          Medium
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
        {finding.statusBadge || 'Verified Seasonal Peak — Not an Anomaly'}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Metadata */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
            <span>Stage 1 of 3</span>
            <span aria-hidden="true">·</span>
            <span>Can I trust the data?</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{rawSourceLabel}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Multi-Partner Feed Health Checker &amp; Auto-Repair Gate
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Eliminate manual feed scrubbing with instant deterministic QA across partner feeds against the {report.expectedWeeks}-week × {report.expectedChannels}-channel canonical Meridian schema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCleanCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Clean CSV
          </button>

          <button
            type="button"
            onClick={handleDownloadManifest}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Provenance JSON
          </button>

          {isFeedLocked ? (
            <button
              type="button"
              onClick={onUnlockForEdits}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
            >
              <Unlock className="w-3.5 h-3.5" />
              Feed Locked · Re-Open QA
            </button>
          ) : (
            <button
              type="button"
              onClick={onApproveAndLock}
              disabled={!report.canLockFeed}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Approve & Lock Clean Meridian Feed
            </button>
          )}
        </div>
      </div>

      {!isFeedLocked && !report.canLockFeed && report.lockBlockerReason && (
        <div className="flex items-center gap-2.5 px-4 py-3 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
          <AlertOctagon className="w-4 h-4 shrink-0 text-red-700" />
          <span>Hard Gate Blocked: {report.lockBlockerReason}</span>
        </div>
      )}

      {/* Deterministic KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs text-slate-500">
            Canonical Grid Coverage
            <InfoTip term="Canonical 104×6 Schema" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {report.cleanRowCount}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              / {report.canonicalTargetRows} cells ({report.expectedWeeks}w × {report.expectedChannels}ch)
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Raw input rows: {report.totalRawRows}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500">Post-Repair Schema Compliance</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-2xl font-semibold font-mono tabular-nums ${
                report.schemaCompliancePct >= 99.9
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              {report.schemaCompliancePct.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500">
              {selectedFixCount}/{autoFixableFindings.length} fixes active
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {report.schemaCompliancePct >= 99.9
              ? 'Ready for Meridian lock'
              : 'Enable remaining fixes for 100%'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500">Repaired 104-Week Media Spend</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              ${(report.cleanTotalSpend / 1e6).toFixed(2)}M
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Raw uncleaned sum: ${(report.rawTotalSpend / 1e9).toFixed(2)}B
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500">QA Gate Status</div>
          <div className="mt-1 flex items-center gap-2">
            {isFeedLocked ? (
              <span className="inline-flex items-center gap-1.5 text-base font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Approved & Locked
              </span>
            ) : (
              <span className="text-base font-semibold text-amber-700">
                Pending Analyst Approval
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {isFeedLocked && lockedAt
              ? `Signed ${new Date(lockedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })} · Tabs 2 & 3 unlocked`
              : 'Review checks below to unlock Tabs 2 & 3'}
          </div>
        </div>
      </div>

      {/* Playable Chrome No-Wifi Dinosaur QA Strip */}
      <ChromeDinoQA
        isFeedLocked={isFeedLocked}
        schemaCompliancePct={report.schemaCompliancePct}
      />

      {/* Audit Table Panel */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Severity-Ranked QA Audit Table
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Toggle deterministic repair rules below. Verified seasonal surges are protected from false-positive filtering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={partnerFilter}
              onChange={(e) => setPartnerFilter(e.target.value)}
              aria-label="Filter by source partner"
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900 text-slate-700"
            >
              <option value="all">All Source Partners</option>
              {availablePartners.map((partner) => (
                <option key={partner} value={partner}>
                  {partner}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter partner, channel, or week..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-2 focus:outline-slate-900 w-52"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'critical', 'high', 'medium', 'verified'] as SeverityFilter[]).map(
                (sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                      severityFilter === sev
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sev === 'verified' ? 'Surge Guard' : sev}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-3 w-12">
                  <input
                    type="checkbox"
                    checked={allFixesChecked}
                    onChange={onSelectAllFixes}
                    disabled={isFeedLocked}
                    aria-label="Toggle all auto-fixes"
                    className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer disabled:opacity-50"
                  />
                </th>
                <th className="py-3 px-3">Severity</th>
                <th className="py-3 px-3">Source Partner</th>
                <th className="py-3 px-3">Finding & Affected Scope</th>
                <th className="py-3 px-3">Observed Anomaly</th>
                <th className="py-3 px-3">Canonical Target</th>
                <th className="py-3 pl-3 pr-6">Proposed Deterministic Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredFindings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    No QA findings match your current filter.
                  </td>
                </tr>
              ) : (
                filteredFindings.map((finding) => {
                  const isChecked = finding.autoFixable
                    ? selectedFixIds.has(finding.id)
                    : true;
                  return (
                    <tr
                      key={finding.id}
                      className={`transition-colors ${
                        finding.severity === 'verified'
                          ? 'bg-emerald-50/30 hover:bg-emerald-50/50'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-3.5 pl-6 pr-3 align-top">
                        {finding.autoFixable ? (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={isFeedLocked}
                            onChange={() => onToggleFix(finding.id)}
                            aria-label={`Apply fix: ${finding.proposedFixLabel}`}
                            className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-slate-900 cursor-pointer disabled:opacity-50"
                          />
                        ) : (
                          <ShieldCheck
                            className="w-4 h-4 mt-0.5 text-emerald-700"
                            aria-label="Protected by smart false-positive guard"
                          />
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top">
                        {renderSeverityLabel(finding)}
                      </td>
                      <td className="py-3.5 px-3 align-top max-w-[180px]">
                        <div className="flex flex-col gap-0.5 text-[11px] font-mono text-slate-700">
                          {(finding.sourcePartners ?? []).map((partner) => (
                            <span key={partner} className="truncate" title={partner}>
                              {partner}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top max-w-xs">
                        <div className="font-medium text-slate-900 text-xs sm:text-sm">
                          {finding.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">
                          {finding.affectedChannel} · {finding.affectedWeeks.length}{' '}
                          {finding.affectedWeeks.length === 1 ? 'week' : 'weeks'}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top max-w-xs">
                        <div className="text-xs font-mono tabular-nums text-slate-700 leading-relaxed">
                          {finding.observedValue}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 align-top max-w-xs">
                        <div className="text-xs font-mono tabular-nums text-slate-600 leading-relaxed">
                          {finding.expectedValue}
                        </div>
                      </td>
                      <td className="py-3.5 pl-3 pr-6 align-top max-w-sm">
                        <div
                          className={`text-xs font-medium ${
                            finding.autoFixable
                              ? isChecked
                                ? 'text-slate-900'
                                : 'text-slate-400 line-through'
                              : 'text-emerald-800'
                          }`}
                        >
                          {finding.proposedFixLabel}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                          {finding.fixActionDescription}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Toggleable Repaired Rows Inspector */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-600">
            Showing {filteredFindings.length} of {report.findings.length} audit checks ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {repairedPreviewRows.length}+
            </span>{' '}
            rows modified or imputed in canonical output
          </div>
          <button
            type="button"
            onClick={() => setShowCleanPreview((v) => !v)}
            className="text-xs font-medium text-slate-900 hover:underline whitespace-nowrap"
          >
            {showCleanPreview ? 'Hide Repaired Row Sample' : 'Inspect Repaired Row Sample'}
          </button>
        </div>

        {showCleanPreview && (
          <div className="border-t border-slate-200 overflow-x-auto bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 pl-6 pr-3">week_start</th>
                  <th className="py-2.5 px-3">channel</th>
                  <th className="py-2.5 px-3 text-right">spend (USD)</th>
                  <th className="py-2.5 px-3 text-right">impressions</th>
                  <th className="py-2.5 px-3 text-right">conversions</th>
                  <th className="py-2.5 pl-3 pr-6">Deterministic Repair Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                {repairedPreviewRows.map((row) => (
                  <tr key={`${row.week_start}-${row.channel}`} className="hover:bg-slate-50">
                    <td className="py-2 pl-6 pr-3 text-slate-700">{row.week_start}</td>
                    <td className="py-2 px-3 text-slate-900 font-medium">{row.channel}</td>
                    <td className="py-2 px-3 text-right text-slate-900">
                      ${row.spend.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-700">
                      {row.impressions.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-700">
                      {row.conversions.toLocaleString('en-US')}
                    </td>
                    <td className="py-2 pl-3 pr-6 font-sans text-emerald-700">
                      {row.repairedBy?.join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Meridian Econometric Readiness, Finance Tie-Out & Provenance Manifest */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Econometric Readiness: Variance & Multicollinearity */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Meridian Econometric Readiness
                <InfoTip term="Multicollinearity (Pearson |r|)" />
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Channel spend variance (CV &ge; 0.08, &ge; 26w) &amp; pairwise multicollinearity (|r| &le; 0.85).
              </p>
            </div>
            <span
              className={`text-xs font-mono tabular-nums font-semibold ${
                Math.abs(report.maxPairwiseR) <= 0.85
                  ? 'text-emerald-700'
                  : 'text-amber-700'
              }`}
            >
              Max |r| = {Math.abs(report.maxPairwiseR).toFixed(2)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                  <th className="py-2.5 pl-6 pr-3 font-medium">Channel</th>
                  <th className="py-2.5 px-3 text-right font-medium">Active Weeks</th>
                  <th className="py-2.5 px-3 text-right font-medium">
                    Spend CV
                    <InfoTip term="Spend Coefficient of Variation (CV)" />
                  </th>
                  <th className="py-2.5 pl-3 pr-6 text-right font-medium">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {report.channelVarianceStats.map((stat) => (
                  <tr key={stat.channel} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pl-6 pr-3 font-sans font-medium text-slate-900">
                      {stat.channel}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {stat.activeWeeks} / {report.expectedWeeks}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {stat.spendCv.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-3 pr-6 text-right font-sans">
                      {stat.sufficient ? (
                        <span className="text-emerald-700 font-medium">Identifiable</span>
                      ) : (
                        <span className="text-red-700 font-medium">Low Variance</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Cadence: {report.cadenceSummary.anchorWeekday} · Misaligned:{' '}
              <span className="font-mono font-medium text-slate-900">
                {report.cadenceSummary.misalignedDates}
              </span>
            </span>
            <span>
              Geo Panel:{' '}
              <span className="font-mono font-medium text-slate-900">
                {report.geoCoverage
                  ? `${report.geoCoverage.detectedGeos.length} geos (${report.geoCoverage.missingGeoCells} missing)`
                  : 'National aggregate'}
              </span>
            </span>
          </div>
        </div>

        {/* Finance Ledger Tie-Out & Provenance Manifest */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Finance Ledger Tie-Out &amp; Provenance Manifest
                <InfoTip term="Finance Ledger Tie-Out" />
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Repaired channel spend reconciled against reference ledger (&plusmn;0.5% tolerance).
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {report.financeTieOut.filter((t) => t.withinTolerance).length}/
              {report.financeTieOut.length} reconciled
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                  <th className="py-2.5 pl-6 pr-3 font-medium">Channel</th>
                  <th className="py-2.5 px-3 text-right font-medium">Repaired Spend</th>
                  <th className="py-2.5 px-3 text-right font-medium">Reference Ledger</th>
                  <th className="py-2.5 pl-3 pr-6 text-right font-medium">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {report.financeTieOut.map((row) => (
                  <tr key={row.channel} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pl-6 pr-3 font-sans font-medium text-slate-900">
                      {row.channel}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-900">
                      ${(row.repairedSpend / 1e6).toFixed(3)}M
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      ${(row.referenceSpend / 1e6).toFixed(3)}M
                    </td>
                    <td
                      className={`py-2.5 pl-3 pr-6 text-right font-semibold ${
                        row.withinTolerance ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.deltaPct >= 0 ? '+' : ''}
                      {row.deltaPct.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-[11px] font-mono text-slate-600 space-y-1">
            <div className="truncate">
              Raw SHA-256: <span className="text-slate-900">{report.provenanceManifest.rawSha256}</span>
            </div>
            <div className="truncate">
              Clean SHA-256: <span className="text-slate-900">{report.provenanceManifest.cleanSha256}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
