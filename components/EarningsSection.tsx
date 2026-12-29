"use client";

import { useMemo, useState } from "react";
import { GrowthReport } from "@/components/GrowthReport";
import { useI18n } from "@/components/I18nProvider";
import { ReturnsTable } from "@/components/ReturnsTable";
import { ReturnsBarChart } from "@/components/charts/ReturnsBarChart";
import { ChevronRightIcon } from "@/components/icons/ActionIcons";
import {
  formatDate,
  formatEur,
  formatMonthYear,
  formatPct,
  formatPctAdaptive,
  formatPercentPoints,
} from "@/lib/format";
import type {
  DailyReturnRow,
  GrowthYear,
  MonthlyReturnRow,
  WeeklyReturnRow,
} from "@/lib/returns";
import {
  FLAT_EUR_THRESHOLD,
  type CurrentPeriodSummaries,
  type PeriodAnalytics,
  type PeriodMetric,
  type YearlyReturnRow,
} from "@/lib/returns-analytics";

type Period = "daily" | "weekly" | "monthly" | "yearly";

type Props = {
  summaries: CurrentPeriodSummaries;
  todayInProgress: boolean;
  analytics: PeriodAnalytics;
  daily: DailyReturnRow[];
  weekly: WeeklyReturnRow[];
  monthly: MonthlyReturnRow[];
  yearly: YearlyReturnRow[];
  growth: GrowthYear[];
  rangeLabel: string;
};

function PeriodStat({
  label,
  metric,
  live = false,
  liveTitle,
  adaptivePct = false,
}: {
  label: string;
  metric: PeriodMetric;
  live?: boolean;
  liveTitle?: string;
  adaptivePct?: boolean;
}) {
  const positive = (metric.returnEur ?? 0) >= 0;
  const sign = positive ? "+" : "";
  const pctSign = (metric.returnPct ?? 0) >= 0 ? "+" : "";
  const color =
    metric.returnEur == null
      ? "text-zinc-100"
      : positive
        ? "text-emerald-400"
        : "text-rose-400";

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
        {live && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-accent"
            title={liveTitle}
          />
        )}
      </div>
      <p className={`mt-1 font-mono text-lg font-semibold tabular-nums ${color}`}>
        {metric.returnEur != null ? `${sign}${formatEur(metric.returnEur)}` : "—"}
      </p>
      {metric.returnPct != null && (
        <p
          className={`font-mono text-xs tabular-nums ${
            positive ? "text-emerald-400/80" : "text-rose-400/80"
          }`}
        >
          {pctSign}
          {adaptivePct
            ? formatPctAdaptive(metric.returnPct)
            : formatPct(metric.returnPct)}
        </p>
      )}
    </div>
  );
}

export function EarningsSection({
  summaries,
  todayInProgress,
  analytics,
  daily,
  weekly,
  monthly,
  yearly,
  growth,
  rangeLabel,
}: Props) {
  const { t } = useI18n();
  const [period, setPeriod] = useState<Period>("monthly");
  const [showTable, setShowTable] = useState(false);

  const periods: { id: Period; label: string }[] = [
    { id: "daily", label: t.earnings.daily },
    { id: "weekly", label: t.earnings.weekly },
    { id: "monthly", label: t.earnings.monthly },
    { id: "yearly", label: t.earnings.yearly },
  ];

  const dailyChartData = useMemo(
    () =>
      daily
        .filter((row) => Math.abs(row.returnEur) > FLAT_EUR_THRESHOLD)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((row) => ({
          date: formatDate(row.date),
          returnPct: row.returnPct,
          returnEur: row.returnEur,
        })),
    [daily],
  );

  const weeklyChartData = useMemo(
    () =>
      [...weekly]
        .sort((a, b) => a.week.localeCompare(b.week))
        .map((row) => ({
          week: formatDate(row.week),
          returnPct: row.returnPct,
          returnEur: row.returnEur,
        })),
    [weekly],
  );

  const monthlyChartData = useMemo(
    () =>
      [...monthly]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((row) => ({
          month: formatMonthYear(row.month),
          returnPct: row.returnPct,
          returnEur: row.returnEur,
        })),
    [monthly],
  );

  const yearlyChartData = useMemo(
    () =>
      [...yearly]
        .sort((a, b) => a.year.localeCompare(b.year))
        .map((row) => ({
          year: row.year,
          returnPct: row.returnPct,
          returnEur: row.returnEur,
        })),
    [yearly],
  );

  const periodSwitcher = (
    <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-1">
      {periods.map((item) => (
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

  const activeDays = analytics.positiveDays + analytics.negativeDays;
  const hasDrawdown =
    analytics.maxDrawdownPct != null && analytics.maxDrawdownPct < -0.0001;
  const hasBreakdown =
    period === "monthly" || period === "yearly"
      ? growth.length > 0
      : period === "daily"
        ? daily.length > 0
        : weekly.length > 0;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <div className="grid grid-cols-2 gap-4 border-b border-zinc-800 p-5 sm:grid-cols-4">
        <PeriodStat
          label={t.earnings.today}
          metric={summaries.today}
          live={todayInProgress}
          liveTitle={t.earnings.dayInProgress}
          adaptivePct
        />
        <PeriodStat label={t.earnings.thisWeek} metric={summaries.week} />
        <PeriodStat label={t.earnings.thisMonth} metric={summaries.month} />
        <PeriodStat label={t.earnings.thisYear} metric={summaries.year} />
      </div>

      {(() => {
        switch (period) {
          case "daily":
            return (
              <ReturnsBarChart
                data={dailyChartData}
                indexKey="date"
                title={t.earnings.dailyEarnings}
                headerLeft={periodSwitcher}
                defaultUnit="eur"
                embedded
              />
            );
          case "weekly":
            return (
              <ReturnsBarChart
                data={weeklyChartData}
                indexKey="week"
                title={t.earnings.weeklyEarnings}
                headerLeft={periodSwitcher}
                defaultUnit="eur"
                embedded
              />
            );
          case "monthly":
            return (
              <ReturnsBarChart
                data={monthlyChartData}
                indexKey="month"
                title={t.earnings.monthlyEarnings}
                headerLeft={periodSwitcher}
                defaultUnit="eur"
                embedded
              />
            );
          case "yearly":
            return (
              <ReturnsBarChart
                data={yearlyChartData}
                indexKey="year"
                title={t.earnings.yearlyEarnings}
                headerLeft={periodSwitcher}
                defaultUnit="eur"
                embedded
              />
            );
          default: {
            const _exhaustive: never = period;
            return _exhaustive;
          }
        }
      })()}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-zinc-800 px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-zinc-400">
          <span>
            {t.earnings.maxDrawdown}{" "}
            <span
              className={`font-mono tabular-nums ${
                hasDrawdown ? "text-rose-400" : "text-zinc-200"
              }`}
            >
              {analytics.maxDrawdownPct != null
                ? formatPct(analytics.maxDrawdownPct)
                : "—"}
            </span>
          </span>

          <span>
            {t.earnings.winRate}{" "}
            <span className="font-mono tabular-nums text-zinc-200">
              {analytics.winRatePct != null
                ? formatPercentPoints(analytics.winRatePct, 0)
                : "—"}
            </span>
            {activeDays > 0 && (
              <span className="ml-1 font-mono tabular-nums text-zinc-500">
                ({analytics.positiveDays}W/{analytics.negativeDays}L)
              </span>
            )}
          </span>

          {analytics.bestDay && analytics.worstDay && (
            <span>
              {t.earnings.bestWorst}{" "}
              <span className="font-mono tabular-nums text-emerald-400">
                {analytics.bestDay.returnPct >= 0 ? "+" : ""}
                {formatPct(analytics.bestDay.returnPct)}
              </span>
              <span className="mx-1 text-zinc-600">/</span>
              <span className="font-mono tabular-nums text-rose-400">
                {analytics.worstDay.returnPct >= 0 ? "+" : ""}
                {formatPct(analytics.worstDay.returnPct)}
              </span>
            </span>
          )}
        </div>

        {hasBreakdown && (
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            aria-expanded={showTable}
            className="inline-flex cursor-pointer items-center gap-1 font-medium text-zinc-400 transition-colors hover:text-zinc-200"
          >
            <ChevronRightIcon
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                showTable ? "rotate-90" : ""
              }`}
            />
            {showTable
              ? t.earnings.hideTable
              : t.earnings.showTable(rangeLabel)}
          </button>
        )}
      </div>

      {showTable && hasBreakdown && (
        <div className="border-t border-zinc-800">
          {period === "monthly" || period === "yearly" ? (
            <GrowthReport years={growth} embedded />
          ) : (
            <ReturnsTable
              key={period}
              period={period}
              daily={daily}
              weekly={weekly}
              monthly={monthly}
              embedded
            />
          )}
        </div>
      )}
    </section>
  );
}
