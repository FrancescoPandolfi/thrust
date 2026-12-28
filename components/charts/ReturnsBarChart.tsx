"use client";

import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useI18n } from "@/components/I18nProvider";
import {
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

type ReturnChartRow = {
  returnPct: number;
  returnEur: number;
};

type MetricUnit = "pct" | "eur";

type Props = {
  data:
    | ({ date: string } & ReturnChartRow)[]
    | ({ week: string } & ReturnChartRow)[]
    | ({ month: string } & ReturnChartRow)[]
    | ({ year: string } & ReturnChartRow)[];
  indexKey: "date" | "week" | "month" | "year";
  title: string;
  headerLeft?: ReactNode;
  embedded?: boolean;
  defaultUnit?: MetricUnit;
};

const UNIT_OPTIONS: { id: MetricUnit; label: string }[] = [
  { id: "pct", label: "%" },
  { id: "eur", label: "€" },
];

function ReturnsTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: ReturnChartRow }[];
  label?: string;
}) {
  if (!active || !payload?.length || label == null) return null;

  const { returnEur, returnPct } = payload[0].payload;
  const positive = returnEur >= 0;
  const prefix = positive ? "+" : "";

  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs shadow-lg">
      <p className="text-zinc-400">{label}</p>
      <p
        className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
          positive ? "text-emerald-400" : "text-rose-400"
        }`}
      >
        {prefix}
        {formatEur(returnEur)} ({prefix}
        {formatPct(returnPct)})
      </p>
    </div>
  );
}

export function ReturnsBarChart({
  data,
  indexKey,
  title,
  headerLeft,
  embedded = false,
  defaultUnit = "pct",
}: Props) {
  const { t } = useI18n();
  const [unit, setUnit] = useState<MetricUnit>(defaultUnit);

  const positives = data.filter((row) => row.returnEur > 0.005).length;
  const negatives = data.filter((row) => row.returnEur < -0.005).length;
  const avgPct =
    data.length > 0
      ? data.reduce((sum, row) => sum + row.returnPct, 0) / data.length
      : null;
  const avgEur =
    data.length > 0
      ? data.reduce((sum, row) => sum + row.returnEur, 0) / data.length
      : null;

  const dataKey = unit === "pct" ? "returnPct" : "returnEur";

  return (
    <section
      className={
        embedded
          ? "p-4"
          : "rounded-xl border border-zinc-800 bg-zinc-900 p-4"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-100">{title}</h2>
          {data.length > 0 && avgPct != null && avgEur != null && (
            <p className="mt-0.5 text-xs text-zinc-400">
              <span className="text-emerald-400">
                {t.charts.positiveCount(positives)}
              </span>
              {" · "}
              <span className="text-rose-400">
                {t.charts.negativeCount(negatives)}
              </span>
              {" · "}
              {t.charts.avg}{" "}
              <span className="font-mono tabular-nums text-zinc-200">
                {unit === "pct"
                  ? `${avgPct >= 0 ? "+" : ""}${formatPctAdaptive(avgPct)}`
                  : `${avgEur >= 0 ? "+" : ""}${formatEur(avgEur)}`}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerLeft}
          <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
            {UNIT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={unit === option.id}
                onClick={() => setUnit(option.id)}
                className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                  unit === option.id
                    ? "bg-zinc-800 text-accent"
                    : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <p className="mt-4 py-8 text-center text-sm text-zinc-400">
          {t.charts.noReturnHistoryChart}
        </p>
      ) : (
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
            >
              <CartesianGrid
                stroke={CHART_GRID}
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey={indexKey}
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fill: CHART_AXIS, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={unit === "pct" ? 58 : 72}
                tickFormatter={(value: number) =>
                  unit === "pct" ? formatPct(value) : formatEurAxis(value)
                }
              />
              <ReferenceLine y={0} stroke={CHART_GRID} />
              <Tooltip
                content={<ReturnsTooltip />}
                cursor={chartTooltipCursor}
                wrapperStyle={chartTooltipWrapperStyle}
                contentStyle={chartTooltipContentStyle}
              />
              <Bar dataKey={dataKey} radius={[4, 4, 0, 0]} maxBarSize={40}>
                {data.map((entry, index) => (
                  <Cell
                    key={`${indexKey}-${index}`}
                    fill={entry.returnEur >= 0 ? CHART_POSITIVE : CHART_NEGATIVE}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
