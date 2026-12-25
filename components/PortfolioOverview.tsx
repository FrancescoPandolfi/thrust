"use client";

import Link from "next/link";
import { AllocationPanel } from "@/components/charts/AllocationPanel";
import { CATEGORY_LABEL_COLORS } from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import {
  formatEur,
  formatPct,
  formatPctAdaptive,
  formatPercentPoints,
} from "@/lib/format";

type AllocationSlice = { name: string; value: number };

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
  const plPositive = totalPlEur >= 0;
  const plSign = plPositive ? "+" : "";
  const plPctSign = totalPlPct >= 0 ? "+" : "";

  const todayPositive = (todayReturnEur ?? 0) >= 0;
  const todaySign = todayPositive ? "+" : "";
  const todayPctSign = (todayReturnPct ?? 0) >= 0 ? "+" : "";

  const barSegments = allocation
    .filter((slice) => slice.value > 0)
    .map((slice, index) => ({
      name: slice.name,
      value: slice.value,
      pct: totalValueEur > 0 ? (slice.value / totalValueEur) * 100 : 0,
      color:
        CATEGORY_LABEL_COLORS[slice.name] ??
        FALLBACK_COLORS[index % FALLBACK_COLORS.length],
    }));

  const bestPerformer =
    positions.length > 0
      ? [...positions].sort((a, b) => b.plPct - a.plPct)[0]
      : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_310px] lg:items-stretch">
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Portfolio Value
            </p>
            <span className="rounded-full border border-zinc-700/80 bg-zinc-950/70 px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
              {positions.length}{" "}
              {positions.length === 1 ? "position" : "positions"}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-zinc-100 sm:text-4xl">
              {formatEur(totalValueEur)}
            </p>
            {todayReturnEur != null && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs tabular-nums ${
                  todayPositive
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                    : "border-rose-500/25 bg-rose-500/10 text-rose-400"
                }`}
              >
                <span>
                  {todaySign}
                  {formatEur(todayReturnEur)}
                  {todayReturnPct != null
                    ? ` (${todayPctSign}${formatPctAdaptive(todayReturnPct)})`
                    : ""}
                </span>
                <span className="font-sans text-[11px] text-zinc-400">
                  today
                </span>
              </span>
            )}
          </div>

          <div
            className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
            role="img"
            aria-label={
              barSegments.length > 0
                ? `Portfolio allocation: ${barSegments
                    .map(
                      (segment) =>
                        `${segment.name} ${formatPercentPoints(segment.pct)}`,
                    )
                    .join(", ")}`
                : "No positions yet"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Total P/L
              </p>
              <span
                className={`font-mono text-xs tabular-nums ${
                  plPositive ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {plPctSign}
                {formatPct(totalPlPct)}
              </span>
            </div>
            <p
              className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
                plPositive ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {plSign}
              {formatEur(totalPlEur)}
            </p>
            <p className="mt-1 truncate text-xs text-zinc-500">
              {bestPerformer
                ? `Top: ${bestPerformer.title} (${bestPerformer.plPct >= 0 ? "+" : ""}${formatPct(bestPerformer.plPct)})`
                : "Unrealized return"}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Invested
            </p>
            <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {formatEur(totalLoadEur)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Cost basis (load value)</p>
          </div>

          <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                Today
              </p>
              {todayReturnPct != null && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    todayPositive ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {todayPctSign}
                  {formatPctAdaptive(todayReturnPct)}
                </span>
              )}
            </div>
            <p
              className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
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
            <p className="mt-1 text-xs text-zinc-500">
              <Link
                href="/returns"
                className="transition-colors hover:text-accent"
              >
                View returns →
              </Link>
            </p>
          </div>
        </div>
      </section>

      <AllocationPanel allocation={allocation} positions={positions} />
    </div>
  );
}
