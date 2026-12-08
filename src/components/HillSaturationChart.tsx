import React, { useEffect, useMemo, useState } from 'react';
import {
  CANONICAL_CHANNELS,
  ChannelSummaryMetric,
  ResponseCurvePoint,
} from '../types/meridian';

interface HillSaturationChartProps {
  points: ResponseCurvePoint[];
  channelsMeta: ChannelSummaryMetric[];
  clientName?: string;
}

const KNOWN_CHANNEL_COLORS: Record<string, string> = {
  YouTube: '#047857', // Alpine emerald (primary headroom)
  Search_NonBrand: '#0369A1', // Deep cobalt
  Search_Brand: '#D97706', // Amber warning ("Brand Search Trap")
  Paid_Social: '#6D28D9', // Muted plum
  DV360_Display: '#475569', // Slate
  Linear_TV: '#DC2626', // Crimson (heavily saturated)
};

const PALETTE_FALLBACK = [
  '#047857',
  '#0369A1',
  '#D97706',
  '#6D28D9',
  '#475569',
  '#DC2626',
  '#0F766E',
  '#4338CA',
];

const KNOWN_CHANNEL_LABELS: Record<string, string> = {
  YouTube: 'YouTube',
  Search_NonBrand: 'Search (Non-Brand)',
  Search_Brand: 'Search (Brand)',
  Paid_Social: 'Paid Social',
  DV360_Display: 'DV360 Display',
  Linear_TV: 'Linear TV',
};

function formatCompactMoney(val: number): string {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1e6).toFixed(2)}M`;
  if (Math.abs(val) >= 1_000) return `$${Math.round(val / 1000).toLocaleString()}k`;
  return `$${Math.round(val)}`;
}

type ChartViewMode = 'roi_vs_mroi' | 'ci_error_bars' | 'hill_saturation';

export const HillSaturationChart: React.FC<HillSaturationChartProps> = ({
  points,
  channelsMeta,
  clientName,
}) => {
  const channelList = useMemo(() => {
    if (channelsMeta.length > 0) return channelsMeta.map((c) => c.channel);
    const fromPts = Array.from(new Set(points.map((p) => p.channel)));
    return fromPts.length > 0 ? fromPts : [...CANONICAL_CHANNELS];
  }, [channelsMeta, points]);

  const channelKey = channelList.join('|');

  const [viewMode, setViewMode] = useState<ChartViewMode>('roi_vs_mroi');
  const [selectedChannels, setSelectedChannels] = useState<Set<string>>(
    () => new Set(channelList)
  );
  const [hoveredPoint, setHoveredPoint] = useState<{
    channel: string;
    point: ResponseCurvePoint;
  } | null>(null);
  const [hoveredMultiplier, setHoveredMultiplier] = useState<number>(1.0);

  useEffect(() => {
    setSelectedChannels(new Set(channelList));
    setHoveredPoint(null);
    setHoveredMultiplier(1.0);
  }, [channelKey]);

  const getColor = (ch: string) => {
    if (KNOWN_CHANNEL_COLORS[ch]) return KNOWN_CHANNEL_COLORS[ch];
    const idx = Math.max(0, channelList.indexOf(ch));
    return PALETTE_FALLBACK[idx % PALETTE_FALLBACK.length];
  };

  const getLabel = (ch: string) => {
    if (KNOWN_CHANNEL_LABELS[ch]) return KNOWN_CHANNEL_LABELS[ch];
    const meta = channelsMeta.find((m) => m.channel === ch);
    return meta?.displayName || ch.replace(/_/g, ' ');
  };

  const toggleChannel = (ch: string) => {
    setSelectedChannels((prev) => {
      const next = new Set(prev);
      if (next.has(ch)) {
        if (next.size > 1) next.delete(ch);
      } else {
        next.add(ch);
      }
      return next;
    });
  };

  const byChannel = useMemo(() => {
    const map = new Map<string, ResponseCurvePoint[]>();
    for (const ch of channelList) map.set(ch, []);
    for (const p of points) {
      if (!map.has(p.channel)) map.set(p.channel, []);
      map.get(p.channel)?.push(p);
    }
    map.forEach((arr) => arr.sort((a, b) => a.spendMultiplier - b.spendMultiplier));
    return map;
  }, [points, channelList]);

  // Dynamic Insight Callouts: Saturated / Avg ROI Trap vs. Top Headroom
  const { trapChannel, headroomChannel, subBreakevenChannel } = useMemo(() => {
    const subBreakeven = channelsMeta.find((c) => c.mroi < 1.0) ?? null;
    const trap =
      channelsMeta.find((c) => c.channel === 'Search_Brand') ??
      [...channelsMeta]
        .filter((c) => c.saturationPct >= 65)
        .sort((a, b) => (b.roi - b.mroi) - (a.roi - a.mroi))[0] ??
      [...channelsMeta].sort((a, b) => b.saturationPct - a.saturationPct)[0] ??
      null;

    const headroom =
      [...channelsMeta]
        .filter((c) => c.channel !== trap?.channel && c.saturationPct < 75)
        .sort((a, b) => b.mroi - a.mroi)[0] ??
      [...channelsMeta].sort((a, b) => b.mroi - a.mroi)[0] ??
      null;

    return {
      trapChannel: trap,
      headroomChannel: headroom,
      subBreakevenChannel: subBreakeven,
    };
  }, [channelsMeta]);

  // Chart dimensions
  const width = 760;
  const height = 340;
  const pad = { top: 24, right: 28, bottom: 44, left: 60 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  // Dynamic scales (matches Track B exact 5.4M / 16.0M / 8.0x when Track B loaded)
  const rawMaxSpendM = Math.max(...points.map((p) => p.spend / 1e6), 0.1);
  const maxSpendM =
    rawMaxSpendM > 4.8 && rawMaxSpendM < 5.35
      ? 5.4
      : Math.max(0.1, Number((rawMaxSpendM * 1.1).toFixed(2)));

  const rawMaxRevM = Math.max(...points.map((p) => p.incrementalRevenue / 1e6), 0.2);
  const maxRevM =
    rawMaxRevM > 14 && rawMaxRevM <= 16.2
      ? 16.0
      : Math.max(0.2, Number((rawMaxRevM * 1.12).toFixed(2)));

  const maxMult = 2.0;
  const peakRoiObserved = Math.max(
    8,
    ...points.map((p) => Math.max(p.roi, p.mroi)),
    ...channelsMeta.map((m) => Math.max(m.ci90RoiHigh, m.ci90MroiHigh))
  );
  const maxRoiVal = peakRoiObserved <= 8 ? 8.0 : Math.ceil(peakRoiObserved);

  const roiTicks = useMemo(() => {
    if (maxRoiVal <= 8) return [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const step = Math.ceil(maxRoiVal / 6);
    const ticks: number[] = [];
    for (let v = 0; v <= maxRoiVal; v += step) ticks.push(v);
    if (!ticks.includes(1)) ticks.push(1);
    if (!ticks.includes(2)) ticks.push(2);
    return ticks.sort((a, b) => a - b);
  }, [maxRoiVal]);

  const revTicksM = useMemo(() => {
    if (maxRevM === 16.0) return [0, 4, 8, 12, 16];
    return [0, 0.25, 0.5, 0.75, 1.0].map((f) => Number((maxRevM * f).toFixed(2)));
  }, [maxRevM]);

  const spendTicksM = useMemo(() => {
    if (maxSpendM === 5.4) return [0, 1, 2, 3, 4, 5];
    return [0, 0.2, 0.4, 0.6, 0.8, 1.0].map((f) => Number((maxSpendM * f).toFixed(2)));
  }, [maxSpendM]);

  const scaleXHill = (spend: number) =>
    pad.left + (Math.min(spend / 1e6, maxSpendM) / maxSpendM) * plotW;
  const scaleYHill = (rev: number) =>
    pad.top + plotH - (Math.min(rev / 1e6, maxRevM) / maxRevM) * plotH;

  const scaleXMult = (mult: number) =>
    pad.left + ((mult - 0.1) / (maxMult - 0.1)) * plotW;
  const scaleYRoi = (val: number) =>
    pad.top + plotH - (Math.min(val, maxRoiVal) / maxRoiVal) * plotH;

  const activeChannels = channelList.filter((c) => selectedChannels.has(c));

  const inspectedRows = useMemo(() => {
    return channelList.map((ch) => {
      const arr = byChannel.get(ch) ?? [];
      const exact =
        arr.find((p) => Math.abs(p.spendMultiplier - hoveredMultiplier) < 0.01) ??
        arr.find((p) => p.isCurrentSpend) ??
        arr[0];
      const meta = channelsMeta.find((m) => m.channel === ch);
      return { ch, point: exact, meta };
    });
  }, [channelList, byChannel, hoveredMultiplier, channelsMeta]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Meridian Hill Saturation, Marginal Return &amp; 90% CI Explorer
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {viewMode === 'roi_vs_mroi'
              ? 'Solid lines show Marginal ROI (mROI); dashed lines show Average ROI; vertical whiskers at 1.0x show 90% mROI credible intervals.'
              : viewMode === 'ci_error_bars'
                ? subBreakevenChannel
                  ? `Hollow rings show Average ROI [90% CI]; solid nodes show Marginal ROI [90% CI], flagging ${subBreakevenChannel.channel} below 1.0x break-even.`
                  : 'Hollow rings show Average ROI [90% CI]; solid nodes show Marginal ROI [90% CI] across all active channels.'
                : 'Concave Hill response curves plotting calibrated channel spend against incremental revenue.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('roi_vs_mroi')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'roi_vs_mroi'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ROI vs. mROI Curves
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ci_error_bars')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'ci_error_bars'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            90% CI Error Bars
          </button>
          <button
            type="button"
            onClick={() => setViewMode('hill_saturation')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'hill_saturation'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Hill Spend Curves
          </button>
        </div>
      </div>

      {/* Saturated ROI Trap vs Top Headroom Callout Strip */}
      {(trapChannel || headroomChannel) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-4">
          {trapChannel && (
            <div className="flex items-start justify-between gap-3 px-4 py-3 bg-amber-50/70 border border-amber-200 rounded-lg">
              <div>
                <div className="text-xs font-semibold text-amber-900">
                  {trapChannel.channel === 'Search_Brand'
                    ? `Brand Search Trap · ${trapChannel.channel}`
                    : `Saturation Compression · ${trapChannel.channel}`}
                </div>
                <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                  High historical ROI (
                  <span className="font-mono tabular-nums font-semibold">
                    {trapChannel.roi.toFixed(2)}x
                  </span>
                  ) masks{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {trapChannel.saturationPct.toFixed(1)}%
                  </span>{' '}
                  Hill saturation—marginal ROI has compressed to{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {trapChannel.mroi.toFixed(2)}x
                  </span>
                  .
                </p>
                <p className="text-[11px] text-amber-900/80 mt-1">
                  In plain English: Looks strong on average, but {clientName ?? 'the brand'} has already captured most easy demand here—extra dollars earn only ${trapChannel.mroi.toFixed(2)}.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-amber-900 whitespace-nowrap">
                {trapChannel.mroi.toFixed(2)}x mROI
              </span>
            </div>
          )}

          {headroomChannel && (
            <div className="flex items-start justify-between gap-3 px-4 py-3 bg-emerald-50/70 border border-emerald-200 rounded-lg">
              <div>
                <div className="text-xs font-semibold text-emerald-900">
                  Primary Scale Headroom · {headroomChannel.channel}
                </div>
                <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                  Only{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {headroomChannel.saturationPct.toFixed(1)}%
                  </span>{' '}
                  saturated at current {formatCompactMoney(headroomChannel.historicalSpend)} spend, delivering{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {headroomChannel.mroi.toFixed(2)}x
                  </span>{' '}
                  mROI on the next incremental dollar.
                </p>
                <p className="text-[11px] text-emerald-900/80 mt-1">
                  In plain English: Plenty of room to grow—every next $1.00 shifted into {getLabel(headroomChannel.channel)} still brings back ${headroomChannel.mroi.toFixed(2)} in new sales.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-emerald-900 whitespace-nowrap">
                {headroomChannel.mroi.toFixed(2)}x mROI
              </span>
            </div>
          )}
        </div>
      )}

      {/* Interactive Channel Legend */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {channelList.map((ch) => {
          const active = selectedChannels.has(ch);
          return (
            <button
              key={ch}
              type="button"
              onClick={() => toggleChannel(ch)}
              className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white border-slate-300 text-slate-900'
                  : 'bg-slate-50 border-slate-200 text-slate-400'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{
                  backgroundColor: active ? getColor(ch) : '#CBD5E1',
                }}
              />
              <span>{getLabel(ch)}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none overflow-visible"
            role="img"
            aria-label="Interactive Meridian Hill Saturation and Marginal ROI chart"
          >
            {/* Horizontal grid lines */}
            {viewMode === 'roi_vs_mroi' || viewMode === 'ci_error_bars'
              ? roiTicks.map((tick) => {
                  const y = scaleYRoi(tick);
                  const isTarget = tick === 2;
                  const isBreakeven = tick === 1;
                  return (
                    <g key={tick}>
                      <line
                        x1={pad.left}
                        x2={width - pad.right}
                        y1={y}
                        y2={y}
                        stroke={
                          isTarget
                            ? '#047857'
                            : isBreakeven
                              ? '#DC2626'
                              : '#E2E8F0'
                        }
                        strokeDasharray={isTarget || isBreakeven ? '4 4' : undefined}
                        strokeWidth={isTarget || isBreakeven ? 1.25 : 1}
                      />
                      <text
                        x={pad.left - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 text-[11px] font-mono tabular-nums"
                      >
                        {tick.toFixed(0)}x
                      </text>
                      {isTarget && (
                        <text
                          x={width - pad.right}
                          y={y - 5}
                          textAnchor="end"
                          className="fill-emerald-700 text-[10px] font-mono"
                        >
                          2.0x Target mROI Floor
                        </text>
                      )}
                      {isBreakeven && (
                        <text
                          x={width - pad.right}
                          y={y - 5}
                          textAnchor="end"
                          className="fill-red-600 text-[10px] font-mono"
                        >
                          1.0x Breakeven
                        </text>
                      )}
                    </g>
                  );
                })
              : revTicksM.map((revM) => {
                  const y = scaleYHill(revM * 1e6);
                  return (
                    <g key={revM}>
                      <line
                        x1={pad.left}
                        x2={width - pad.right}
                        y1={y}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth={1}
                      />
                      <text
                        x={pad.left - 10}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 text-[11px] font-mono tabular-nums"
                      >
                        {revM >= 1 || revM === 0
                          ? `$${Number(revM.toFixed(1))}M`
                          : `$${Math.round(revM * 1000)}k`}
                      </text>
                    </g>
                  );
                })}

            {/* X-axis grid & ticks */}
            {viewMode === 'roi_vs_mroi' ? (
              [0.2, 0.5, 0.8, 1.0, 1.2, 1.5, 1.8, 2.0].map((mult) => {
                const x = scaleXMult(mult);
                const isCurrent = mult === 1.0;
                return (
                  <g key={mult}>
                    <line
                      x1={x}
                      x2={x}
                      y1={pad.top}
                      y2={height - pad.bottom}
                      stroke={isCurrent ? '#0F172A' : '#F1F5F9'}
                      strokeDasharray={isCurrent ? '3 3' : undefined}
                      strokeWidth={isCurrent ? 1.25 : 1}
                    />
                    <text
                      x={x}
                      y={height - pad.bottom + 18}
                      textAnchor="middle"
                      className={`text-[11px] font-mono tabular-nums ${
                        isCurrent ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                      }`}
                    >
                      {mult.toFixed(1)}x
                    </text>
                  </g>
                );
              })
            ) : viewMode === 'ci_error_bars' ? (
              activeChannels.map((ch, idx) => {
                const slotW = plotW / Math.max(1, activeChannels.length);
                const cx = pad.left + slotW * idx + slotW / 2;
                return (
                  <g key={ch}>
                    <line
                      x1={cx}
                      x2={cx}
                      y1={pad.top}
                      y2={height - pad.bottom}
                      stroke="#F1F5F9"
                      strokeWidth={1}
                    />
                    <text
                      x={cx}
                      y={height - pad.bottom + 18}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-medium"
                    >
                      {getLabel(ch)}
                    </text>
                  </g>
                );
              })
            ) : (
              spendTicksM.map((spM) => {
                const x = scaleXHill(spM * 1e6);
                return (
                  <g key={spM}>
                    <line
                      x1={x}
                      x2={x}
                      y1={pad.top}
                      y2={height - pad.bottom}
                      stroke="#F1F5F9"
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={height - pad.bottom + 18}
                      textAnchor="middle"
                      className="fill-slate-500 text-[11px] font-mono tabular-nums"
                    >
                      {spM >= 1 || spM === 0
                        ? `$${Number(spM.toFixed(1))}M`
                        : `$${Math.round(spM * 1000)}k`}
                    </text>
                  </g>
                );
              })
            )}

            {/* Axis Labels */}
            <text
              x={pad.left + plotW / 2}
              y={height - 6}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {viewMode === 'roi_vs_mroi'
                ? 'Spend Multiplier Relative to Historical Baseline (1.0x = Current Spend)'
                : viewMode === 'ci_error_bars'
                  ? 'Channels at Baseline Spend (Left Whisker = Average ROI 90% CI · Right Whisker = Marginal ROI 90% CI)'
                  : 'Channel Media Spend'}
            </text>

            {/* Curves & Interval Whiskers */}
            {viewMode === 'ci_error_bars'
              ? activeChannels.map((ch, idx) => {
                  const meta = channelsMeta.find((m) => m.channel === ch);
                  if (!meta) return null;
                  const color = getColor(ch);
                  const slotW = plotW / Math.max(1, activeChannels.length);
                  const cx = pad.left + slotW * idx + slotW / 2;
                  const xRoi = cx - 12;
                  const xMroi = cx + 12;
                  const yRoiLo = scaleYRoi(meta.ci90RoiLow);
                  const yRoiHi = scaleYRoi(meta.ci90RoiHigh);
                  const yRoiMid = scaleYRoi(meta.roi);
                  const yMroiLo = scaleYRoi(meta.ci90MroiLow);
                  const yMroiHi = scaleYRoi(meta.ci90MroiHigh);
                  const yMroiMid = scaleYRoi(meta.mroi);

                  return (
                    <g key={ch}>
                      <line
                        x1={xRoi}
                        x2={xRoi}
                        y1={yRoiHi}
                        y2={yRoiLo}
                        stroke={color}
                        strokeWidth={2}
                        opacity={0.55}
                      />
                      <line x1={xRoi - 5} x2={xRoi + 5} y1={yRoiHi} y2={yRoiHi} stroke={color} strokeWidth={1.75} opacity={0.55} />
                      <line x1={xRoi - 5} x2={xRoi + 5} y1={yRoiLo} y2={yRoiLo} stroke={color} strokeWidth={1.75} opacity={0.55} />
                      <circle
                        cx={xRoi}
                        cy={yRoiMid}
                        r={4.5}
                        fill="#FFFFFF"
                        stroke={color}
                        strokeWidth={2}
                      />
                      <text
                        x={xRoi}
                        y={yRoiHi - 6}
                        textAnchor="middle"
                        className="fill-slate-600 text-[9px] font-mono tabular-nums"
                      >
                        {meta.roi.toFixed(2)}x
                      </text>

                      <line
                        x1={xMroi}
                        x2={xMroi}
                        y1={yMroiHi}
                        y2={yMroiLo}
                        stroke={color}
                        strokeWidth={2.5}
                      />
                      <line x1={xMroi - 5} x2={xMroi + 5} y1={yMroiHi} y2={yMroiHi} stroke={color} strokeWidth={2} />
                      <line x1={xMroi - 5} x2={xMroi + 5} y1={yMroiLo} y2={yMroiLo} stroke={color} strokeWidth={2} />
                      <circle
                        cx={xMroi}
                        cy={yMroiMid}
                        r={5}
                        fill={color}
                        stroke="#FFFFFF"
                        strokeWidth={1.5}
                      />
                      <text
                        x={xMroi}
                        y={yMroiHi - 6}
                        textAnchor="middle"
                        className="fill-slate-900 text-[9px] font-mono tabular-nums font-semibold"
                      >
                        {meta.mroi.toFixed(2)}x
                      </text>
                    </g>
                  );
                })
              : (
                <>
                  {viewMode === 'roi_vs_mroi' && (
                    <g pointerEvents="none">
                      <line
                        x1={scaleXMult(hoveredMultiplier)}
                        x2={scaleXMult(hoveredMultiplier)}
                        y1={pad.top}
                        y2={height - pad.bottom}
                        stroke="#0F172A"
                        strokeWidth={1.5}
                        opacity={0.75}
                      />
                      <text
                        x={scaleXMult(hoveredMultiplier)}
                        y={pad.top - 7}
                        textAnchor="middle"
                        className="fill-slate-900 text-[10px] font-mono tabular-nums font-semibold"
                      >
                        {hoveredMultiplier.toFixed(1)}x
                      </text>
                    </g>
                  )}

                  {activeChannels.map((ch) => {
                    const arr = byChannel.get(ch) ?? [];
                    if (arr.length === 0) return null;
                    const color = getColor(ch);
                    const meta = channelsMeta.find((m) => m.channel === ch);
                    const inspected =
                      arr.find(
                        (p) => Math.abs(p.spendMultiplier - hoveredMultiplier) < 0.01
                      ) ?? arr.find((p) => p.isCurrentSpend);

                    if (viewMode === 'roi_vs_mroi') {
                      const mroiPath = arr
                        .map(
                          (p, i) =>
                            `${i === 0 ? 'M' : 'L'} ${scaleXMult(p.spendMultiplier).toFixed(
                              1
                            )} ${scaleYRoi(p.mroi).toFixed(1)}`
                        )
                        .join(' ');
                      const roiPath = arr
                        .map(
                          (p, i) =>
                            `${i === 0 ? 'M' : 'L'} ${scaleXMult(p.spendMultiplier).toFixed(
                              1
                            )} ${scaleYRoi(p.roi).toFixed(1)}`
                        )
                        .join(' ');
                      const curr = arr.find((p) => p.isCurrentSpend);

                      return (
                        <g key={ch}>
                          <path
                            d={roiPath}
                            fill="none"
                            stroke={color}
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            opacity={0.45}
                          />
                          <path
                            d={mroiPath}
                            fill="none"
                            stroke={color}
                            strokeWidth={2.5}
                          />
                          {curr && meta && (
                            <>
                              <line
                                x1={scaleXMult(curr.spendMultiplier)}
                                x2={scaleXMult(curr.spendMultiplier)}
                                y1={scaleYRoi(meta.ci90MroiHigh)}
                                y2={scaleYRoi(meta.ci90MroiLow)}
                                stroke={color}
                                strokeWidth={1.5}
                                opacity={0.45}
                              />
                              <line
                                x1={scaleXMult(curr.spendMultiplier) - 4}
                                x2={scaleXMult(curr.spendMultiplier) + 4}
                                y1={scaleYRoi(meta.ci90MroiHigh)}
                                y2={scaleYRoi(meta.ci90MroiHigh)}
                                stroke={color}
                                strokeWidth={1.5}
                                opacity={0.45}
                              />
                              <line
                                x1={scaleXMult(curr.spendMultiplier) - 4}
                                x2={scaleXMult(curr.spendMultiplier) + 4}
                                y1={scaleYRoi(meta.ci90MroiLow)}
                                y2={scaleYRoi(meta.ci90MroiLow)}
                                stroke={color}
                                strokeWidth={1.5}
                                opacity={0.45}
                              />
                              {Math.abs(hoveredMultiplier - 1.0) > 0.01 && (
                                <circle
                                  cx={scaleXMult(curr.spendMultiplier)}
                                  cy={scaleYRoi(curr.mroi)}
                                  r={3.5}
                                  fill="#FFFFFF"
                                  stroke={color}
                                  strokeWidth={1.5}
                                  opacity={0.65}
                                />
                              )}
                            </>
                          )}
                          {inspected && (
                            <>
                              <circle
                                cx={scaleXMult(inspected.spendMultiplier)}
                                cy={scaleYRoi(inspected.roi)}
                                r={4.5}
                                fill="#FFFFFF"
                                stroke={color}
                                strokeWidth={2}
                              />
                              <circle
                                cx={scaleXMult(inspected.spendMultiplier)}
                                cy={scaleYRoi(inspected.mroi)}
                                r={5.5}
                                fill={color}
                                stroke="#FFFFFF"
                                strokeWidth={1.75}
                              />
                            </>
                          )}
                          {arr.map((p) => (
                            <circle
                              key={`${ch}-${p.spendMultiplier}`}
                              cx={scaleXMult(p.spendMultiplier)}
                              cy={scaleYRoi(p.mroi)}
                              r={8}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => {
                                setHoveredPoint({ channel: ch, point: p });
                                setHoveredMultiplier(p.spendMultiplier);
                              }}
                            />
                          ))}
                        </g>
                      );
                    } else {
                      const hillPath = arr
                        .map(
                          (p, i) =>
                            `${i === 0 ? 'M' : 'L'} ${scaleXHill(p.spend).toFixed(
                              1
                            )} ${scaleYHill(p.incrementalRevenue).toFixed(1)}`
                        )
                        .join(' ');
                      const curr = arr.find((p) => p.isCurrentSpend);

                      return (
                        <g key={ch}>
                          <path
                            d={hillPath}
                            fill="none"
                            stroke={color}
                            strokeWidth={2.5}
                          />
                          {curr && Math.abs(hoveredMultiplier - 1.0) > 0.01 && (
                            <circle
                              cx={scaleXHill(curr.spend)}
                              cy={scaleYHill(curr.incrementalRevenue)}
                              r={4}
                              fill="#FFFFFF"
                              stroke={color}
                              strokeWidth={1.75}
                              opacity={0.7}
                            />
                          )}
                          {inspected && (
                            <>
                              <line
                                x1={scaleXHill(inspected.spend)}
                                x2={scaleXHill(inspected.spend)}
                                y1={scaleYHill(inspected.incrementalRevenue)}
                                y2={height - pad.bottom}
                                stroke={color}
                                strokeDasharray="2 3"
                                strokeWidth={1}
                                opacity={0.4}
                              />
                              <circle
                                cx={scaleXHill(inspected.spend)}
                                cy={scaleYHill(inspected.incrementalRevenue)}
                                r={5.5}
                                fill={color}
                                stroke="#FFFFFF"
                                strokeWidth={2}
                              />
                            </>
                          )}
                          {arr.map((p) => (
                            <circle
                              key={`${ch}-${p.spendMultiplier}`}
                              cx={scaleXHill(p.spend)}
                              cy={scaleYHill(p.incrementalRevenue)}
                              r={8}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => {
                                setHoveredPoint({ channel: ch, point: p });
                                setHoveredMultiplier(p.spendMultiplier);
                              }}
                            />
                          ))}
                        </g>
                      );
                    }
                  })}
                </>
              )}
          </svg>
        </div>

        {/* Cross-section Inspector Panel */}
        <div className="xl:col-span-4 border border-slate-200 rounded-lg p-4 bg-slate-50/70">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Spend Multiplier Inspector
              </div>
              <div className="text-xs text-slate-500">
                {viewMode === 'ci_error_bars'
                  ? '90% CI bars anchored at 1.0x baseline'
                  : 'Hover curve or drag slider'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {Math.abs(hoveredMultiplier - 1.0) > 0.01 && (
                <button
                  type="button"
                  onClick={() => {
                    setHoveredMultiplier(1.0);
                    setHoveredPoint(null);
                  }}
                  className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline"
                >
                  Reset 1.0x
                </button>
              )}
              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                {hoveredMultiplier.toFixed(1)}x
              </span>
            </div>
          </div>

          <div className="py-3">
            <input
              type="range"
              min={0.1}
              max={2.0}
              step={0.1}
              value={hoveredMultiplier}
              onChange={(e) => {
                setHoveredMultiplier(parseFloat(e.target.value));
                setHoveredPoint(null);
              }}
              className="w-full accent-slate-900 cursor-pointer"
              aria-label="Inspect spend multiplier across channels"
            />
          </div>

          <div className="divide-y divide-slate-200">
            {inspectedRows.map(({ ch, point }) => {
              if (!point) return null;
              const isHighlighted = hoveredPoint?.channel === ch;
              return (
                <div
                  key={ch}
                  className={`py-2 px-1.5 rounded transition-colors ${
                    isHighlighted ? 'bg-white' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900">
                      <span
                        className="w-2 h-2 rounded-xs"
                        style={{ backgroundColor: getColor(ch) }}
                      />
                      {getLabel(ch)}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-600">
                      {formatCompactMoney(point.spend)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    <span>ROI {point.roi.toFixed(2)}x</span>
                    <span className="text-slate-900 font-medium">
                      mROI {point.mroi.toFixed(2)}x
                    </span>
                    <span>{point.saturationPct.toFixed(1)}% sat</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
