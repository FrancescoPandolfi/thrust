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
import { useI18n } from "@/components/I18nProvider";
import {
  CHART_ACCENT,
  CHART_AXIS,
  CHART_GRID,
  CHART_NEGATIVE,
  CHART_POSITIVE,
  NET_WORTH_COLORS,
  chartTooltipContentStyle,
  chartTooltipCursor,
  chartTooltipWrapperStyle,
} from "@/components/charts/chartTheme";
import {
  formatDate,
  formatEur,
  formatEurAxis,
  formatPct,
  formatPctAdaptive,
  formatPercentPoints,
} from "@/lib/format";
import {
  maskNetWorthParts,
  type NetWorthIncludes,
  type NetWorthPoint,
} from "@/lib/net-worth-calc";
import type { PerformancePoint } from "@/lib/returns-analytics";

type ChartMode = "total" | "stacked" | "return";
type YScaleMode = "full" | "fit" | "zoom";

type ChartRow = {
  date: string;
  label: string;
  positionsEur: number;
  cashEur: number;
  realEstateEur: number;
  totalEur: number;
};

type Props = {
  points: NetWorthPoint[];
  returnSeries: PerformancePoint[];
  totalMarketEur: number | null;
  includes: NetWorthIncludes;
  rangeLabel: string;
};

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

function NetWorthTooltip({
  active,
  payload,
  includes,
  labels,
}: {
  active?: boolean;
  payload?: { payload: ChartRow }[];
  includes: NetWorthIncludes;
  labels: { portfolio: string; liquidity: string; realEstate: string };
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const total = row.totalEur;

  const items = [
    {
      label: labels.portfolio,
      value: row.positionsEur,
      color: NET_WORTH_COLORS.portfolio,
    },
    ...(includes.cash
      ? [
          {
            label: labels.liquidity,
            value: row.cashEur,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate
      ? [
          {
            label: labels.realEstate,
            value: row.realEstateEur,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ];

  return (
    <div className="min-w-[195px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="text-zinc-400">{row.label}</p>
      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-zinc-100">
        {formatEur(total)}
      </p>
      {items.length > 1 && (
        <ul className="mt-2 space-y-1 border-t border-zinc-800 pt-2">
          {items.map((item) => {
            const pct = total > 0 ? (item.value / total) * 100 : 0;
            return (
              <li
                key={item.label}
                className="flex items-center justify-between gap-4"
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.label}
                </span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {formatEur(item.value)}
                  <span className="ml-1.5 text-zinc-500">
                    {formatPercentPoints(pct, 0)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ReturnTooltip({
  active,
  payload,
  dayLabel,
}: {
  active?: boolean;
  payload?: { payload: PerformancePoint }[];
  dayLabel: string;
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
        <span className="text-zinc-400">{dayLabel}</span>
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

export function NetWorthHistoryChart({
  points,
  returnSeries,
  totalMarketEur,
  includes,
  rangeLabel,
}: Props) {
  const { t } = useI18n();
  const [mode, setMode] = useState<ChartMode>("total");
  const [scaleMode, setScaleMode] = useState<YScaleMode>("fit");

  const chartModes: { id: ChartMode; label: string }[] = [
    { id: "total", label: t.charts.modeNetWorth },
    { id: "stacked", label: t.charts.modeStacked },
    { id: "return", label: t.charts.modeReturn },
  ];

  const yScaleModes = [
    { id: "full" as const, label: t.charts.scaleFull, title: t.charts.scaleFullTitle },
    { id: "fit" as const, label: t.charts.scaleFit, title: t.charts.scaleFitTitle },
    { id: "zoom" as const, label: t.charts.scaleZoom, title: t.charts.scaleZoomTitle },
  ];

  const hasNetWorth = points.length > 0;
  const hasReturns = returnSeries.length > 0;

  if (!hasNetWorth && !hasReturns) {
    return (
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="text-sm font-medium text-zinc-100">
          {t.charts.growthOverTime}
        </h2>
        <p className="mt-4 py-8 text-center text-sm text-zinc-400">
          {t.charts.noHistory}
        </p>
      </section>
    );
  }

  const effectiveMode: ChartMode =
    mode === "return" && !hasReturns
      ? "total"
      : mode !== "return" && !hasNetWorth
        ? "return"
        : mode;

  const data: ChartRow[] = points.map((point) => {
    const masked = maskNetWorthParts(point, includes);
    return {
      date: point.date,
      label: formatDate(point.date),
      positionsEur: masked.positionsEur,
      cashEur: masked.cashEur,
      realEstateEur: masked.realEstateEur,
      totalEur: masked.positionsEur + masked.cashEur + masked.realEstateEur,
    };
  });

  const first = data[0];
  const last = data[data.length - 1];
  const nwDeltaEur = first && last ? last.totalEur - first.totalEur : 0;
  const nwDeltaPct =
    first && first.totalEur > 0 ? nwDeltaEur / first.totalEur : null;
  const nwPositive = nwDeltaEur >= 0;

  const latestReturnPct = hasReturns
    ? returnSeries[returnSeries.length - 1].cumulativePct
    : 0;
  const returnStroke = latestReturnPct >= 0 ? CHART_POSITIVE : CHART_NEGATIVE;

  const yDomain =
    hasNetWorth && effectiveMode !== "return"
      ? valueDomain(
          data.map((row) => row.totalEur),
          effectiveMode === "stacked" ? "full" : scaleMode,
        )
      : ([0, 100] as [number, number]);

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-100">
            {t.charts.growthOverTime}
          </h2>
          {effectiveMode === "return" && hasReturns ? (
            <p className="mt-0.5 text-xs text-zinc-400">
              <span
                className={`font-mono tabular-nums ${
                  latestReturnPct >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {latestReturnPct >= 0 ? "+" : ""}
                {formatPct(latestReturnPct)}
              </span>
              {totalMarketEur != null && (
                <span className="ml-1.5 font-mono tabular-nums text-zinc-300">
                  ({totalMarketEur >= 0 ? "+" : ""}
                  {formatEur(totalMarketEur)})
                </span>
              )}{" "}
              {t.charts.investmentsTwr(rangeLabel)}
            </p>
          ) : (
            data.length > 1 && (
              <p className="mt-0.5 text-xs text-zinc-400">
                <span
                  className={`font-mono tabular-nums ${
                    nwPositive ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {nwPositive ? "+" : ""}
                  {formatEur(nwDeltaEur)}
                  {nwDeltaPct != null
                    ? ` (${nwPositive ? "+" : ""}${formatPct(nwDeltaPct)})`
                    : ""}
                </span>{" "}
                {t.charts.sinceDate(first.label, rangeLabel)}
              </p>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
            {chartModes.map((item) => {
              const disabled =
                (item.id === "return" && !hasReturns) ||
                (item.id !== "return" && !hasNetWorth);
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

          {effectiveMode === "total" && (
            <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
              {yScaleModes.map((scale) => (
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
          {effectiveMode === "return" ? (
            <AreaChart
              data={returnSeries}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="nwReturnFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={returnStroke}
                    stopOpacity={0.3}
                  />
                  <stop offset="95%" stopColor={returnStroke} stopOpacity={0} />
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
                content={<ReturnTooltip dayLabel={t.charts.day} />}
                cursor={chartTooltipCursor}
                wrapperStyle={chartTooltipWrapperStyle}
                contentStyle={chartTooltipContentStyle}
              />
              <Area
                type="monotone"
                dataKey="cumulativePct"
                stroke={returnStroke}
                strokeWidth={2}
                fill="url(#nwReturnFill)"
                dot={{
                  r: returnSeries.length === 1 ? 4 : 0,
                  fill: returnStroke,
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                  fill: returnStroke,
                  stroke: "rgb(9 9 11)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          ) : (
            <AreaChart
              data={data}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <defs>
                <linearGradient id="nwTotalFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={CHART_ACCENT}
                    stopOpacity={0.35}
                  />
                  <stop offset="95%" stopColor={CHART_ACCENT} stopOpacity={0} />
                </linearGradient>
                <linearGradient
                  id="nwPortfolioFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor={NET_WORTH_COLORS.portfolio}
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="95%"
                    stopColor={NET_WORTH_COLORS.portfolio}
                    stopOpacity={0.08}
                  />
                </linearGradient>
                <linearGradient id="nwCashFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={NET_WORTH_COLORS.cash}
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="95%"
                    stopColor={NET_WORTH_COLORS.cash}
                    stopOpacity={0.08}
                  />
                </linearGradient>
                <linearGradient
                  id="nwRealEstateFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="5%"
                    stopColor={NET_WORTH_COLORS.realEstate}
                    stopOpacity={0.45}
                  />
                  <stop
                    offset="95%"
                    stopColor={NET_WORTH_COLORS.realEstate}
                    stopOpacity={0.08}
                  />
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
                domain={yDomain}
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={76}
                tickFormatter={formatEurAxis}
              />
              <Tooltip
                content={
                  <NetWorthTooltip
                    includes={includes}
                    labels={{
                      portfolio: t.netWorth.portfolio,
                      liquidity: t.netWorth.liquidity,
                      realEstate: t.netWorth.realEstate,
                    }}
                  />
                }
                cursor={chartTooltipCursor}
                wrapperStyle={chartTooltipWrapperStyle}
                contentStyle={chartTooltipContentStyle}
              />

              {effectiveMode === "total" ? (
                <Area
                  type="monotone"
                  dataKey="totalEur"
                  stroke={CHART_ACCENT}
                  strokeWidth={2}
                  fill="url(#nwTotalFill)"
                  dot={{
                    r: data.length === 1 ? 4 : 2,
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
              ) : (
                <>
                  <Area
                    type="monotone"
                    dataKey="positionsEur"
                    stackId="nw"
                    stroke={NET_WORTH_COLORS.portfolio}
                    strokeWidth={1.75}
                    fill="url(#nwPortfolioFill)"
                  />
                  {includes.cash && (
                    <Area
                      type="monotone"
                      dataKey="cashEur"
                      stackId="nw"
                      stroke={NET_WORTH_COLORS.cash}
                      strokeWidth={1.75}
                      fill="url(#nwCashFill)"
                    />
                  )}
                  {includes.realEstate && (
                    <Area
                      type="monotone"
                      dataKey="realEstateEur"
                      stackId="nw"
                      stroke={NET_WORTH_COLORS.realEstate}
                      strokeWidth={1.75}
                      fill="url(#nwRealEstateFill)"
                    />
                  )}
                </>
              )}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
