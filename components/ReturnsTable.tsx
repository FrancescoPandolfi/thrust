"use client";

import { useState } from "react";
import { formatDate, formatEur, formatMonthYear, formatPct } from "@/lib/format";
import type {
  DailyReturnRow,
  MonthlyReturnRow,
  WeeklyReturnRow,
} from "@/lib/returns";

type Period = "daily" | "weekly" | "monthly";

type Props = {
  period: Period;
  daily: DailyReturnRow[];
  weekly: WeeklyReturnRow[];
  monthly: MonthlyReturnRow[];
  embedded?: boolean;
};

type TableRow = {
  key: string;
  label: string;
  startValueEur: number;
  endValueEur: number;
  returnEur: number;
  returnPct: number;
};

const INITIAL_VISIBLE = 20;
const FLAT_THRESHOLD = 0.005;

function rowsForPeriod(
  period: Period,
  daily: DailyReturnRow[],
  weekly: WeeklyReturnRow[],
  monthly: MonthlyReturnRow[],
): TableRow[] {
  switch (period) {
    case "daily":
      return daily.map((row) => ({
        key: row.date,
        label: formatDate(row.date),
        startValueEur: row.startValueEur,
        endValueEur: row.endValueEur,
        returnEur: row.returnEur,
        returnPct: row.returnPct,
      }));
    case "weekly":
      return weekly.map((row) => ({
        key: row.week,
        label: formatDate(row.week),
        startValueEur: row.startValueEur,
        endValueEur: row.endValueEur,
        returnEur: row.returnEur,
        returnPct: row.returnPct,
      }));
    case "monthly":
      return monthly.map((row) => ({
        key: row.month,
        label: formatMonthYear(row.month),
        startValueEur: row.startValueEur,
        endValueEur: row.endValueEur,
        returnEur: row.returnEur,
        returnPct: row.returnPct,
      }));
    default: {
      const _exhaustive: never = period;
      return _exhaustive;
    }
  }
}

function periodColumnLabel(period: Period): string {
  switch (period) {
    case "daily":
      return "Date";
    case "weekly":
      return "Week";
    case "monthly":
      return "Month";
    default: {
      const _exhaustive: never = period;
      return _exhaustive;
    }
  }
}

export function ReturnsTable({
  period,
  daily,
  weekly,
  monthly,
  embedded = false,
}: Props) {
  const [showAll, setShowAll] = useState(false);
  const rows = rowsForPeriod(period, daily, weekly, monthly);

  if (rows.length === 0) {
    return (
      <div
        className={
          embedded
            ? "p-8 text-center text-sm text-zinc-400"
            : "rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-400"
        }
      >
        No return history yet. A daily snapshot runs at midnight (Europe/Rome).
      </div>
    );
  }

  const maxAbsPct = rows.reduce(
    (max, row) => Math.max(max, Math.abs(row.returnPct)),
    0,
  );
  const visibleRows = showAll ? rows : rows.slice(0, INITIAL_VISIBLE);
  const hasMore = rows.length > INITIAL_VISIBLE;

  return (
    <div
      className={
        embedded
          ? ""
          : "overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-left text-xs uppercase tracking-wide text-zinc-400">
              <th className="px-4 py-3">{periodColumnLabel(period)}</th>
              <th className="px-4 py-3 text-right">Start value</th>
              <th className="px-4 py-3 text-right">End value</th>
              <th className="px-4 py-3 text-right">Δ EUR</th>
              <th className="px-4 py-3 text-right">Δ %</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => {
              const isFlat = Math.abs(row.returnEur) < FLAT_THRESHOLD;
              const positive = row.returnEur >= 0;
              const colorClass = isFlat
                ? "text-zinc-500"
                : positive
                  ? "text-emerald-400"
                  : "text-rose-400";
              const barPct =
                maxAbsPct > 0
                  ? (Math.abs(row.returnPct) / maxAbsPct) * 100
                  : 0;

              return (
                <tr
                  key={row.key}
                  className="border-b border-zinc-800/60 transition-colors even:bg-zinc-900/50 hover:bg-zinc-800/25"
                >
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap text-zinc-300">
                    {row.label}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-400">
                    {formatEur(row.startValueEur)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-zinc-200">
                    {formatEur(row.endValueEur)}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${colorClass}`}
                  >
                    {isFlat
                      ? "—"
                      : `${positive ? "+" : ""}${formatEur(row.returnEur)}`}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2.5">
                      <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-zinc-800 sm:block">
                        {!isFlat && barPct > 0 && (
                          <div
                            className={`h-full rounded-full ${
                              positive ? "bg-emerald-400" : "bg-rose-400"
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        )}
                      </div>
                      <span
                        className={`min-w-[64px] font-mono tabular-nums ${colorClass}`}
                      >
                        {isFlat
                          ? "—"
                          : `${positive ? "+" : ""}${formatPct(row.returnPct)}`}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-2.5 text-xs">
          <span className="text-zinc-500">
            Showing {visibleRows.length} of {rows.length} entries
          </span>
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="cursor-pointer rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            {showAll ? "Show less" : `Show all (${rows.length})`}
          </button>
        </div>
      )}
    </div>
  );
}
