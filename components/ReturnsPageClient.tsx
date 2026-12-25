"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { GrowthReport } from "@/components/GrowthReport";
import { ReturnsOverview } from "@/components/ReturnsOverview";
import { ReturnsTable } from "@/components/ReturnsTable";
import { TodayAttributionTable } from "@/components/TodayAttributionTable";
import { ReturnsBarChart } from "@/components/charts/ReturnsBarChart";
import { ReturnsPerformanceChart } from "@/components/charts/ReturnsPerformanceChart";
import { ChevronRightIcon } from "@/components/icons/ActionIcons";
import { formatDate, formatMonthYear } from "@/lib/format";
import { buildPeriodAnalytics } from "@/lib/returns-analytics";
import type {
  ChartPoint,
  DailyReturnRow,
  GrowthYear,
  MonthlyReturnRow,
  TodayAttributionRow,
  WeeklyReturnRow,
} from "@/lib/returns";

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

const PERIODS: { id: Period; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
];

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
  const [showHistory, setShowHistory] = useState(false);

  const currentRange = searchParams.get("range") ?? "3M";

  const setRange = useCallback(
    (label: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("range", label);
      router.push(`/returns?${params.toString()}`);
    },
    [router, searchParams],
  );

  const analytics = useMemo(
    () => buildPeriodAnalytics(daily, today),
    [daily, today],
  );

  const dailyChartData = useMemo(
    () =>
      [...daily]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          date: formatDate(d.date),
          returnPct: d.returnPct,
          returnEur: d.returnEur,
        })),
    [daily],
  );

  const weeklyChartData = useMemo(
    () =>
      [...weekly]
        .sort((a, b) => a.week.localeCompare(b.week))
        .map((w) => ({
          week: formatDate(w.week),
          returnPct: w.returnPct,
          returnEur: w.returnEur,
        })),
    [weekly],
  );

  const monthlyChartData = useMemo(
    () =>
      [...monthly]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((m) => ({
          month: formatMonthYear(m.month),
          returnPct: m.returnPct,
          returnEur: m.returnEur,
        })),
    [monthly],
  );

  const valueChartData = useMemo(() => {
    const chartPoints = new Map<string, number>();
    for (const point of chart) {
      chartPoints.set(point.date, point.positionsValueEur);
    }
    if (today.endValueEur != null) {
      chartPoints.set(today.date, today.endValueEur);
    }
    return [...chartPoints.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, positionsValueEur]) => ({
        date: formatDate(date),
        positionsValueEur,
      }));
  }, [chart, today.date, today.endValueEur]);

  const activePeriodCount =
    period === "daily"
      ? daily.length
      : period === "weekly"
        ? weekly.length
        : monthly.length;

  const periodSwitcher = (
    <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
      {PERIODS.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={period === item.id}
          onClick={() => setPeriod(item.id)}
          className={`cursor-pointer rounded px-2.5 py-0.5 text-xs font-medium transition-colors ${
            period === item.id
              ? "bg-zinc-800 text-accent"
              : "text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-100">Returns</h1>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          {RANGES.map((range) => (
            <button
              key={range.label}
              type="button"
              aria-pressed={currentRange === range.label}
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

      <ReturnsOverview
        today={today}
        analytics={analytics}
        rangeLabel={currentRange}
      />

      <ReturnsPerformanceChart
        series={analytics.series}
        valueSeries={valueChartData}
      />

      {today.attribution && today.attribution.length > 0 && (
        <TodayAttributionTable
          rows={today.attribution}
          bookReturnEur={today.returnEur}
        />
      )}

      <GrowthReport years={growth} />

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        {(() => {
          switch (period) {
            case "daily":
              return (
                <ReturnsBarChart
                  data={dailyChartData}
                  indexKey="date"
                  title="Daily returns"
                  headerLeft={periodSwitcher}
                  embedded
                />
              );
            case "weekly":
              return (
                <ReturnsBarChart
                  data={weeklyChartData}
                  indexKey="week"
                  title="Weekly returns"
                  headerLeft={periodSwitcher}
                  embedded
                />
              );
            case "monthly":
              return (
                <ReturnsBarChart
                  data={monthlyChartData}
                  indexKey="month"
                  title="Monthly returns"
                  headerLeft={periodSwitcher}
                  embedded
                />
              );
            default: {
              const _exhaustive: never = period;
              return _exhaustive;
            }
          }
        })()}

        {activePeriodCount > 0 && (
          <div className="border-t border-zinc-800">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              aria-expanded={showHistory}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800/40 hover:text-zinc-200"
            >
              <span className="inline-flex items-center gap-1.5">
                <ChevronRightIcon
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    showHistory ? "rotate-90" : ""
                  }`}
                />
                {showHistory ? "Hide table" : `Show table (${activePeriodCount})`}
              </span>
              <span className="text-zinc-500">{currentRange}</span>
            </button>
            {showHistory && (
              <div className="border-t border-zinc-800">
                <ReturnsTable
                  key={period}
                  period={period}
                  daily={daily}
                  weekly={weekly}
                  monthly={monthly}
                  embedded
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
