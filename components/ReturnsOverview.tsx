"use client";

import {
  formatDate,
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
  const todayValue =
    today.returnEur != null
      ? `${todaySign}${formatEur(today.returnEur)}`
      : "—";
  const todayPctText =
    today.returnPct != null
      ? `${todayPctSign}${formatPctAdaptive(today.returnPct)}`
      : null;

  const activeDays = analytics.positiveDays + analytics.negativeDays;
  const winWidth =
    activeDays > 0 ? (analytics.positiveDays / activeDays) * 100 : 0;

  const maxDd = analytics.maxDrawdownPct;
  const hasDrawdown = maxDd != null && maxDd < -0.0001;

  const netFlow = today.netFlowEur ?? 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_350px] lg:items-stretch">
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Period Return ({rangeLabel})
            </p>
            <span className="rounded-full border border-zinc-700/80 bg-zinc-950/70 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
              Time-weighted (TWR)
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-2">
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
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs tabular-nums ${
                  eurPositive
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                    : "border-rose-500/25 bg-rose-500/10 text-rose-400"
                }`}
              >
                <span>
                  {eurPositive ? "+" : ""}
                  {formatEur(totalEur)}
                </span>
                <span className="font-sans text-[11px] text-zinc-400">
                  market return
                </span>
              </span>
            )}
          </div>

          {analytics.startDate && analytics.endDate && (
            <p className="mt-1.5 text-xs text-zinc-500">
              {formatDate(analytics.startDate)} → {formatDate(analytics.endDate)}
              {" · "}
              {analytics.series.length}{" "}
              {analytics.series.length === 1 ? "day" : "days"}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Today
              </p>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
                {today.inProgress && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-accent"
                    title="Day in progress"
                  />
                )}
                {formatDate(today.date)}
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline gap-2">
              <p
                className={`font-mono text-lg font-semibold tabular-nums ${
                  today.returnEur == null
                    ? "text-zinc-100"
                    : todayPositive
                      ? "text-emerald-400"
                      : "text-rose-400"
                }`}
              >
                {todayValue}
              </p>
              {todayPctText && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    todayPositive ? "text-emerald-400/80" : "text-rose-400/80"
                  }`}
                >
                  {todayPctText}
                </span>
              )}
            </div>

            <p className="mt-1 truncate text-xs text-zinc-500">
              {netFlow !== 0
                ? `Flows ${netFlow >= 0 ? "+" : ""}${formatEur(netFlow)} excluded`
                : today.startValueEur != null
                  ? `Open ${formatEur(today.startValueEur)}`
                  : "Waiting for midnight snapshot"}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Win rate
              </p>
              {activeDays > 0 && (
                <span className="font-mono text-xs tabular-nums text-zinc-400">
                  <span className="text-emerald-400">
                    {analytics.positiveDays}W
                  </span>
                  <span className="mx-1 text-zinc-600">/</span>
                  <span className="text-rose-400">
                    {analytics.negativeDays}L
                  </span>
                </span>
              )}
            </div>

            <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {analytics.winRatePct != null
                ? formatPercentPoints(analytics.winRatePct)
                : "—"}
            </p>

            {activeDays > 0 ? (
              <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-rose-500/40">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-300"
                  style={{ width: `${winWidth}%` }}
                />
              </div>
            ) : (
              <p className="mt-1 text-xs text-zinc-500">No active days yet</p>
            )}
          </div>

          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Max drawdown
              </p>
              <span className="text-[11px] text-zinc-500">{rangeLabel}</span>
            </div>

            <p
              className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
                hasDrawdown ? "text-rose-400" : "text-zinc-100"
              }`}
            >
              {maxDd == null ? "—" : formatPct(maxDd)}
            </p>

            <p className="mt-1 truncate text-xs text-zinc-500">
              {hasDrawdown && analytics.maxDrawdownDate
                ? `Trough on ${formatDate(analytics.maxDrawdownDate)}`
                : "Peak-to-trough decline"}
            </p>
          </div>
        </div>
      </section>

      <aside className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Period stats
            </h2>
            {activeDays > 0 && (
              <span className="text-xs text-zinc-500">
                {activeDays} active {activeDays === 1 ? "day" : "days"}
              </span>
            )}
          </div>

          <dl className="mt-3 divide-y divide-zinc-800/70 text-sm">
            <div className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-xs text-zinc-400">Best day</dt>
              <dd className="text-right font-mono tabular-nums">
                {analytics.bestDay ? (
                  <>
                    <span className="text-emerald-400">
                      {analytics.bestDay.returnPct >= 0 ? "+" : ""}
                      {formatPct(analytics.bestDay.returnPct)}
                    </span>
                    <span className="block text-[11px] text-zinc-500">
                      {analytics.bestDay.returnEur >= 0 ? "+" : ""}
                      {formatEur(analytics.bestDay.returnEur)} ·{" "}
                      {formatDate(analytics.bestDay.date)}
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-500">—</span>
                )}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-xs text-zinc-400">Worst day</dt>
              <dd className="text-right font-mono tabular-nums">
                {analytics.worstDay ? (
                  <>
                    <span className="text-rose-400">
                      {analytics.worstDay.returnPct >= 0 ? "+" : ""}
                      {formatPct(analytics.worstDay.returnPct)}
                    </span>
                    <span className="block text-[11px] text-zinc-500">
                      {analytics.worstDay.returnEur >= 0 ? "+" : ""}
                      {formatEur(analytics.worstDay.returnEur)} ·{" "}
                      {formatDate(analytics.worstDay.date)}
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-500">—</span>
                )}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-xs text-zinc-400">Avg active day</dt>
              <dd className="text-right font-mono tabular-nums">
                {analytics.avgDailyPct != null &&
                analytics.avgDailyEur != null ? (
                  <>
                    <span
                      className={
                        analytics.avgDailyPct >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }
                    >
                      {analytics.avgDailyPct >= 0 ? "+" : ""}
                      {formatPctAdaptive(analytics.avgDailyPct)}
                    </span>
                    <span className="ml-1.5 text-xs text-zinc-500">
                      ({analytics.avgDailyEur >= 0 ? "+" : ""}
                      {formatEur(analytics.avgDailyEur)})
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-500">—</span>
                )}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-xs text-zinc-400">Volatility (ann.)</dt>
              <dd className="text-right font-mono tabular-nums text-zinc-200">
                {analytics.annualizedVolatility != null
                  ? formatPct(analytics.annualizedVolatility)
                  : "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5 text-xs">
          <span className="text-zinc-500">
            {today.inProgress ? "Current value" : "End value"}
          </span>
          <span className="font-mono tabular-nums text-zinc-200">
            {today.endValueEur != null ? formatEur(today.endValueEur) : "—"}
          </span>
        </div>
      </aside>
    </div>
  );
}
