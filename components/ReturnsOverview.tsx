"use client";

import {
  formatEur,
  formatPct,
  formatPctAdaptive,
  formatPercentPoints,
} from "@/lib/format";
import type { PeriodAnalytics } from "@/lib/returns-analytics";

type TodaySummary = {
  date: string;
  startValueEur: number | null;
  endValueEur: number | null;
  returnEur: number | null;
  returnPct: number | null;
  inProgress: boolean;
  openingSource?: "snapshot" | null;
  netFlowEur?: number;
};

type Props = {
  today: TodaySummary;
  analytics: PeriodAnalytics;
  rangeLabel: string;
};

export function ReturnsOverview({ today, analytics, rangeLabel }: Props) {
  const cumPct = analytics.cumulativeReturnPct;
  const totalEur = analytics.totalMarketEur;
  const cumPositive = (cumPct ?? 0) >= 0;
  const eurPositive = (totalEur ?? 0) >= 0;

  const todayPositive = (today.returnEur ?? 0) >= 0;
  const todaySign = todayPositive ? "+" : "";
  const todayPctSign = (today.returnPct ?? 0) >= 0 ? "+" : "";

  const activeDays = analytics.positiveDays + analytics.negativeDays;
  const maxDd = analytics.maxDrawdownPct;
  const hasDrawdown = maxDd != null && maxDd < -0.0001;

  return (
    <section className="flex flex-col justify-between gap-6 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
          Return ({rangeLabel})
        </p>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p
            className={`font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${
              cumPct == null
                ? "text-zinc-100"
                : cumPositive
                  ? "text-emerald-400"
                  : "text-rose-400"
            }`}
          >
            {cumPct == null
              ? "—"
              : `${cumPositive ? "+" : ""}${formatPct(cumPct)}`}
          </p>
          {totalEur != null && (
            <p
              className={`font-mono text-base tabular-nums ${
                eurPositive ? "text-emerald-400/90" : "text-rose-400/90"
              }`}
            >
              {eurPositive ? "+" : ""}
              {formatEur(totalEur)}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 border-t border-zinc-800 pt-4 sm:grid-cols-4">
        <div>
          <div className="flex items-center gap-1.5">
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              Today
            </p>
            {today.inProgress && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent"
                title="Day in progress"
              />
            )}
          </div>
          <p
            className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
              today.returnEur == null
                ? "text-zinc-100"
                : todayPositive
                  ? "text-emerald-400"
                  : "text-rose-400"
            }`}
          >
            {today.returnEur != null
              ? `${todaySign}${formatEur(today.returnEur)}`
              : "—"}
          </p>
          {today.returnPct != null && (
            <p
              className={`font-mono text-xs tabular-nums ${
                todayPositive ? "text-emerald-400/80" : "text-rose-400/80"
              }`}
            >
              {todayPctSign}
              {formatPctAdaptive(today.returnPct)}
            </p>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            Max drawdown
          </p>
          <p
            className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
              hasDrawdown ? "text-rose-400" : "text-zinc-100"
            }`}
          >
            {maxDd == null ? "—" : formatPct(maxDd)}
          </p>
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            Win rate
          </p>
          <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
            {analytics.winRatePct != null
              ? formatPercentPoints(analytics.winRatePct, 0)
              : "—"}
          </p>
          {activeDays > 0 && (
            <p className="font-mono text-xs tabular-nums text-zinc-500">
              {analytics.positiveDays}W / {analytics.negativeDays}L
            </p>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            Best / Worst day
          </p>
          {analytics.bestDay && analytics.worstDay ? (
            <div className="mt-1 font-mono text-sm tabular-nums">
              <p className="font-semibold text-emerald-400">
                {analytics.bestDay.returnPct >= 0 ? "+" : ""}
                {formatPct(analytics.bestDay.returnPct)}
              </p>
              <p className="text-rose-400">
                {analytics.worstDay.returnPct >= 0 ? "+" : ""}
                {formatPct(analytics.worstDay.returnPct)}
              </p>
            </div>
          ) : (
            <p className="mt-1 font-mono text-lg font-semibold text-zinc-100">
              —
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
