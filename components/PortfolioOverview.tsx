"use client";

import Link from "next/link";
import { useI18n } from "@/components/I18nProvider";
import { AllocationPanel } from "@/components/charts/AllocationPanel";
import {
  CATEGORY_COLORS,
  CATEGORY_LABEL_COLORS,
} from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import {
  formatEur,
  formatPct,
  formatPctAdaptive,
  formatPercentPoints,
} from "@/lib/format";
import { getCategoryLabel } from "@/lib/i18n";
import type { Category } from "@/lib/schema";

type AllocationSlice = { category?: Category; name: string; value: number };

type Props = {
  totalValueEur: number;
  totalLoadEur: number;
  totalPlEur: number;
  totalPlPct: number;
  todayReturnEur: number | null;
  todayReturnPct: number | null;
  allocation: AllocationSlice[];
  positions: ComputedPosition[];
};

const FALLBACK_COLORS = ["#DFFF00", "#fbbf24", "#38bdf8", "#a78bfa", "#34d399"];

export function PortfolioOverview({
  totalValueEur,
  totalLoadEur,
  totalPlEur,
  totalPlPct,
  todayReturnEur,
  todayReturnPct,
  allocation,
  positions,
}: Props) {
  const { locale, t } = useI18n();
  const plPositive = totalPlEur >= 0;
  const plSign = plPositive ? "+" : "";
  const plPctSign = totalPlPct >= 0 ? "+" : "";

  const todayPositive = (todayReturnEur ?? 0) >= 0;
  const todaySign = todayPositive ? "+" : "";
  const todayPctSign = (todayReturnPct ?? 0) >= 0 ? "+" : "";

  const barSegments = allocation
    .filter((slice) => slice.value > 0)
    .map((slice, index) => ({
      name: slice.category
        ? getCategoryLabel(slice.category, locale)
        : slice.name,
      value: slice.value,
      pct: totalValueEur > 0 ? (slice.value / totalValueEur) * 100 : 0,
      color:
        (slice.category ? CATEGORY_COLORS[slice.category] : undefined) ??
        CATEGORY_LABEL_COLORS[slice.name] ??
        FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    }));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_290px] lg:items-stretch">
      <section className="flex flex-col justify-between gap-6 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            {t.portfolio.portfolioValue}
          </p>
          <p className="mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums text-zinc-100 sm:text-4xl">
            {formatEur(totalValueEur)}
          </p>

          <div
            className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-zinc-800"
            role="img"
            aria-label={
              barSegments.length > 0
                ? `${t.portfolio.allocation}: ${barSegments
                    .map(
                      (segment) =>
                        `${segment.name} ${formatPercentPoints(segment.pct)}`,
                    )
                    .join(", ")}`
                : t.portfolio.noPositionsYet
            }
          >
            {barSegments.map((segment, index) => (
              <div
                key={segment.name}
                title={`${segment.name}: ${formatEur(segment.value)} (${formatPercentPoints(segment.pct)})`}
                className={`h-full transition-[width] duration-300 ${
                  index > 0 ? "border-l-2 border-zinc-900" : ""
                }`}
                style={{
                  width: `${segment.pct}%`,
                  backgroundColor: segment.color,
                }}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-zinc-800 pt-4 sm:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              {t.portfolio.totalPl}
            </p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                plPositive ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {plSign}
              {formatEur(totalPlEur)}
            </p>
            <p
              className={`font-mono text-xs tabular-nums ${
                plPositive ? "text-emerald-400/80" : "text-rose-400/80"
              }`}
            >
              {plPctSign}
              {formatPct(totalPlPct)}
            </p>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              {t.portfolio.invested}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {formatEur(totalLoadEur)}
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs uppercase tracking-wide text-zinc-500">
                {t.portfolio.today}
              </p>
              <Link
                href="/net-worth"
                className="text-xs text-zinc-500 transition-colors hover:text-accent"
              >
                {t.portfolio.details}
              </Link>
            </div>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                todayReturnEur == null
                  ? "text-zinc-100"
                  : todayPositive
                    ? "text-emerald-400"
                    : "text-rose-400"
              }`}
            >
              {todayReturnEur != null
                ? `${todaySign}${formatEur(todayReturnEur)}`
                : "—"}
            </p>
            {todayReturnPct != null && (
              <p
                className={`font-mono text-xs tabular-nums ${
                  todayPositive ? "text-emerald-400/80" : "text-rose-400/80"
                }`}
              >
                {todayPctSign}
                {formatPctAdaptive(todayReturnPct)}
              </p>
            )}
          </div>
        </div>
      </section>

      <AllocationPanel allocation={allocation} positions={positions} />
    </div>
  );
}
