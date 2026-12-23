"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { GrowthReport } from "@/components/GrowthReport";
import { ReturnsBarChart } from "@/components/charts/ReturnsBarChart";
import { ReturnsOverview } from "@/components/ReturnsOverview";
import { ReturnsTable } from "@/components/ReturnsTable";
import type {
  ChartPoint,
  DailyReturnRow,
  GrowthYear,
  MonthlyReturnRow,
  TodayAttributionRow,
  WeeklyReturnRow,
} from "@/lib/returns";
import { formatDate, formatMonthYear } from "@/lib/format";

type TodaySummary = {
  date: string;
  startValueEur: number | null;
  endValueEur: number | null;
  returnEur: number | null;
  returnPct: number | null;
  inProgress: boolean;
  openingSource?: "snapshot" | null;
  netFlowEur?: number;
  attribution?: TodayAttributionRow[];
};

type Props = {
  today: TodaySummary;
  growth: GrowthYear[];
  daily: DailyReturnRow[];
  weekly: WeeklyReturnRow[];
  monthly: MonthlyReturnRow[];
  chart: ChartPoint[];
};

const RANGES = [
  { label: "1M", days: 30 },
  { label: "3M", days: 90 },
  { label: "6M", days: 180 },
  { label: "1Y", days: 365 },
  { label: "All", days: null },
] as const;

type Period = "daily" | "weekly" | "monthly";

export function ReturnsPageClient({
  today,
  growth,
  daily,
  weekly,
  monthly,
  chart,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [period, setPeriod] = useState<Period>("daily");

  const currentRange = searchParams.get("range") ?? "3M";

  const setRange = useCallback(
    (label: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("range", label);
      router.push(`/returns?${params.toString()}`);
    },
    [router, searchParams],
  );

  const dailyChartData = [...daily]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      date: formatDate(d.date),
      returnPct: d.returnPct,
      returnEur: d.returnEur,
    }));

  const weeklyChartData = [...weekly]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((w) => ({
      week: formatDate(w.week),
      returnPct: w.returnPct,
      returnEur: w.returnEur,
    }));

  const monthlyChartData = [...monthly]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      month: formatMonthYear(m.month),
      returnPct: m.returnPct,
      returnEur: m.returnEur,
    }));

  const chartPoints = new Map<string, number>();
  for (const point of chart) {
    chartPoints.set(point.date, point.positionsValueEur);
  }
  if (today.endValueEur != null) {
    chartPoints.set(today.date, today.endValueEur);
  }
  const chartData = [...chartPoints.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, positionsValueEur]) => ({
      date: formatDate(date),
      positionsValueEur,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-100">Returns</h1>
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          {RANGES.map((range) => (
            <button
              key={range.label}
              type="button"
              onClick={() => setRange(range.label)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                currentRange === range.label
                  ? "bg-zinc-800 text-accent"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      <ReturnsOverview today={today} chart={chartData} />

      <GrowthReport years={growth} />

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setPeriod("daily")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                period === "daily"
                  ? "bg-zinc-800 text-accent"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setPeriod("weekly")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                period === "weekly"
                  ? "bg-zinc-800 text-accent"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setPeriod("monthly")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                period === "monthly"
                  ? "bg-zinc-800 text-accent"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {(() => {
          switch (period) {
            case "daily":
              return (
                <ReturnsBarChart
                  data={dailyChartData}
                  indexKey="date"
                  title="Daily returns"
                />
              );
            case "weekly":
              return (
                <ReturnsBarChart
                  data={weeklyChartData}
                  indexKey="week"
                  title="Weekly returns"
                />
              );
            case "monthly":
              return (
                <ReturnsBarChart
                  data={monthlyChartData}
                  indexKey="month"
                  title="Monthly returns"
                />
              );
            default: {
              const _exhaustive: never = period;
              return _exhaustive;
            }
          }
        })()}
      </section>

      <section>
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
          <div className="border-b border-zinc-800 px-4 py-3">
            <h2 className="text-sm font-medium text-zinc-200">History</h2>
          </div>
          <ReturnsTable
            period={period}
            daily={daily}
            weekly={weekly}
            monthly={monthly}
            embedded
          />
        </div>
      </section>
    </div>
  );
}
