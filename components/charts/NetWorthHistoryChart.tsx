"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CHART_ACCENT,
  CHART_AXIS,
  CHART_GRID,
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
  formatPercentPoints,
} from "@/lib/format";
import {
  maskNetWorthParts,
  type NetWorthIncludes,
  type NetWorthPoint,
} from "@/lib/net-worth-calc";

type ChartMode = "total" | "stacked";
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
  includes: NetWorthIncludes;
  rangeLabel: string;
};

const CHART_MODES: { id: ChartMode; label: string }[] = [
  { id: "total", label: "Total" },
  { id: "stacked", label: "Stacked" },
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

function NetWorthTooltip({
  active,
  payload,
  includes,
}: {
  active?: boolean;
  payload?: { payload: ChartRow }[];
  includes: NetWorthIncludes;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const total = row.totalEur;

  const items = [
    {
      label: "Portfolio",
      value: row.positionsEur,
      color: NET_WORTH_COLORS.portfolio,
    },
    ...(includes.cash
      ? [
          {
            label: "Cash",
            value: row.cashEur,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate
      ? [
          {
            label: "Real Estate",
            value: row.realEstateEur,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ];

  return (
    <div className="min-w-[200px] rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-xs shadow-lg">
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

export function NetWorthHistoryChart({ points, includes, rangeLabel }: Props) {
  const [mode, setMode] = useState<ChartMode>("total");
  const [scaleMode, setScaleMode] = useState<YScaleMode>("fit");

  if (points.length === 0) {
    return (
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="text-sm font-medium text-zinc-100">
          Net worth over time
        </h2>
        <p className="mt-4 py-8 text-center text-sm text-zinc-400">
          No net worth history yet. Snapshots are captured daily at midnight
          (Europe/Rome).
        </p>
      </section>
    );
  }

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
  const deltaEur = last.totalEur - first.totalEur;
  const deltaPct = first.totalEur > 0 ? deltaEur / first.totalEur : null;
  const deltaPositive = deltaEur >= 0;
  const deltaSign = deltaPositive ? "+" : "";

  const values = data.map((row) => row.totalEur);
  const yDomain =
    mode === "stacked"
      ? valueDomain(values, "full")
      : valueDomain(values, scaleMode);

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-100">
            Net worth over time
          </h2>
          {data.length > 1 && (
            <p className="mt-0.5 text-xs text-zinc-400">
              <span
                className={`font-mono tabular-nums ${
                  deltaPositive ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {deltaSign}
                {formatEur(deltaEur)}
                {deltaPct != null
                  ? ` (${deltaSign}${formatPct(deltaPct)})`
                  : ""}
              </span>{" "}
              since {first.label} ({rangeLabel})
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
            {CHART_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={mode === item.id}
                onClick={() => setMode(item.id)}
                className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                  mode === item.id
                    ? "bg-zinc-800 text-accent"
                    : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {mode === "total" && (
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
          <AreaChart
            data={data}
            margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
          >
            <defs>
              <linearGradient id="nwTotalFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_ACCENT} stopOpacity={0.35} />
                <stop offset="95%" stopColor={CHART_ACCENT} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="nwPortfolioFill" x1="0" y1="0" x2="0" y2="1">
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
              <linearGradient id="nwRealEstateFill" x1="0" y1="0" x2="0" y2="1">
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
              content={<NetWorthTooltip includes={includes} />}
              cursor={chartTooltipCursor}
              wrapperStyle={chartTooltipWrapperStyle}
              contentStyle={chartTooltipContentStyle}
            />

            {mode === "total" ? (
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
        </ResponsiveContainer>
      </div>

      {mode === "stacked" && (
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-zinc-800 pt-2.5 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: NET_WORTH_COLORS.portfolio }}
            />
            Portfolio
          </span>
          {includes.cash && (
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: NET_WORTH_COLORS.cash }}
              />
              Cash
            </span>
          )}
          {includes.realEstate && (
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: NET_WORTH_COLORS.realEstate }}
              />
              Real Estate
            </span>
          )}
        </div>
      )}
    </section>
  );
}
