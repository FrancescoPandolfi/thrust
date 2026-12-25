"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CHART_ACCENT,
  CHART_AXIS,
  CHART_GRID,
  CHART_NEGATIVE,
  CHART_POSITIVE,
  chartTooltipContentStyle,
  chartTooltipCursor,
  chartTooltipWrapperStyle,
} from "@/components/charts/chartTheme";
import {
  formatEur,
  formatEurAxis,
  formatPct,
  formatPctAdaptive,
} from "@/lib/format";
import type { PerformancePoint } from "@/lib/returns-analytics";

type ChartMode = "cumulative" | "value";
type YScaleMode = "full" | "fit" | "zoom";

type ValueChartPoint = {
  date: string;
  positionsValueEur: number;
};

type Props = {
  series: PerformancePoint[];
  valueSeries: ValueChartPoint[];
};

const MODES: { id: ChartMode; label: string }[] = [
  { id: "cumulative", label: "Cumulative %" },
  { id: "value", label: "Value €" },
];

const Y_SCALE_MODES = [
  { id: "full" as const, label: "Full", title: "Axis from zero" },
  { id: "fit" as const, label: "Auto", title: "Fit data range" },
  { id: "zoom" as const, label: "Zoom", title: "Tight zoom on variations" },
] as const;

function paddedValueDomain(
  values: number[],
  paddingRatio: number,
): [number, number] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  if (span === 0) {
    const cushion = Math.max(Math.abs(min) * 0.02, 500);
    return [Math.max(0, min - cushion), max + cushion];
  }

  const cushion = span * paddingRatio;
  return [Math.max(0, min - cushion), max + cushion];
}

function valueDomain(values: number[], mode: YScaleMode): [number, number] {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min;
  const topCushion = Math.max(span * 0.05, max * 0.02, 500);

  switch (mode) {
    case "full":
      return [0, max + topCushion];
    case "fit":
      return paddedValueDomain(values, 0.1);
    case "zoom":
      return paddedValueDomain(values, 0.02);
    default: {
      const _exhaustive: never = mode;
      return _exhaustive;
    }
  }
}

function PerformanceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: PerformancePoint }[];
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const cumPos = row.cumulativePct >= 0;
  const dayPos = row.dayReturnEur >= 0;

  return (
    <div className="min-w-[190px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="text-zinc-400">{row.label}</p>
      <p
        className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
          cumPos ? "text-emerald-400" : "text-rose-400"
        }`}
      >
        {cumPos ? "+" : ""}
        {formatPct(row.cumulativePct)}
      </p>
      <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-zinc-800 pt-1.5">
        <span className="text-zinc-400">Day</span>
        <span
          className={`font-mono tabular-nums ${
            dayPos ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {dayPos ? "+" : ""}
          {formatEur(row.dayReturnEur)} ({dayPos ? "+" : ""}
          {formatPctAdaptive(row.dayReturnPct)})
        </span>
      </div>
    </div>
  );
}

function ValueTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length || label == null) return null;
  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="text-zinc-400">{label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-100">
        {formatEur(payload[0].value)}
      </p>
    </div>
  );
}

export function ReturnsPerformanceChart({ series, valueSeries }: Props) {
  const [mode, setMode] = useState<ChartMode>("cumulative");
  const [scaleMode, setScaleMode] = useState<YScaleMode>("fit");

  const hasPerformance = series.length > 0;
  const hasValues = valueSeries.length > 0;

  if (!hasPerformance && !hasValues) {
    return (
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="text-sm font-medium text-zinc-100">Performance</h2>
        <p className="mt-4 py-8 text-center text-sm text-zinc-400">
          No portfolio history yet.
        </p>
      </section>
    );
  }

  const effectiveMode: ChartMode = !hasPerformance ? "value" : mode;
  const latestCum = hasPerformance
    ? series[series.length - 1].cumulativePct
    : 0;
  const cumStroke = latestCum >= 0 ? CHART_POSITIVE : CHART_NEGATIVE;

  const valueDomainRange = hasValues
    ? valueDomain(
        valueSeries.map((point) => point.positionsValueEur),
        scaleMode,
      )
    : ([0, 100] as [number, number]);

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-zinc-100">Performance</h2>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
            {MODES.map((item) => {
              const disabled = item.id === "cumulative" && !hasPerformance;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  aria-pressed={effectiveMode === item.id}
                  onClick={() => setMode(item.id)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    effectiveMode === item.id
                      ? "bg-zinc-800 text-accent"
                      : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {effectiveMode === "value" && (
            <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
              {Y_SCALE_MODES.map((scale) => (
                <button
                  key={scale.id}
                  type="button"
                  title={scale.title}
                  aria-pressed={scaleMode === scale.id}
                  onClick={() => setScaleMode(scale.id)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                    scaleMode === scale.id
                      ? "bg-zinc-800 text-accent"
                      : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
                  }`}
                >
                  {scale.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 h-72">
        <ResponsiveContainer width="100%" height="100%">
          {effectiveMode === "value" ? (
            <AreaChart
              data={valueSeries}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="retValueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={CHART_ACCENT}
                    stopOpacity={0.35}
                  />
                  <stop offset="95%" stopColor={CHART_ACCENT} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke={CHART_GRID}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={valueDomainRange}
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={76}
                tickFormatter={formatEurAxis}
              />
              <Tooltip
                content={<ValueTooltip />}
                cursor={chartTooltipCursor}
                wrapperStyle={chartTooltipWrapperStyle}
                contentStyle={chartTooltipContentStyle}
              />
              <Area
                type="monotone"
                dataKey="positionsValueEur"
                stroke={CHART_ACCENT}
                strokeWidth={2}
                fill="url(#retValueFill)"
                dot={{
                  r: valueSeries.length === 1 ? 4 : 0,
                  fill: CHART_ACCENT,
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                  fill: CHART_ACCENT,
                  stroke: "rgb(9 9 11)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          ) : (
            <AreaChart
              data={series}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="retCumFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={cumStroke} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={cumStroke} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke={CHART_GRID}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={62}
                tickFormatter={(value: number) => formatPct(value)}
              />
              <ReferenceLine y={0} stroke={CHART_GRID} strokeDasharray="3 3" />
              <Tooltip
                content={<PerformanceTooltip />}
                cursor={chartTooltipCursor}
                wrapperStyle={chartTooltipWrapperStyle}
                contentStyle={chartTooltipContentStyle}
              />
              <Area
                type="monotone"
                dataKey="cumulativePct"
                stroke={cumStroke}
                strokeWidth={2}
                fill="url(#retCumFill)"
                dot={{
                  r: series.length === 1 ? 4 : 0,
                  fill: cumStroke,
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                  fill: cumStroke,
                  stroke: "rgb(9 9 11)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
