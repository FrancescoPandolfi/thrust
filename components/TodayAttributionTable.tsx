"use client";

import { useState } from "react";
import { ChevronRightIcon } from "@/components/icons/ActionIcons";
import { formatEur, formatNumber } from "@/lib/format";
import type { TodayAttributionRow } from "@/lib/returns";

type Props = {
  rows: TodayAttributionRow[];
  bookReturnEur: number | null;
};

const ZERO_THRESHOLD = 0.005;

function plClass(value: number | null): string {
  if (value == null || Math.abs(value) < ZERO_THRESHOLD) return "text-zinc-600";
  return value > 0 ? "text-emerald-400" : "text-rose-400";
}

function formatSignedEur(value: number | null): string {
  if (value == null || Math.abs(value) < ZERO_THRESHOLD) return "—";
  return `${value > 0 ? "+" : ""}${formatEur(value)}`;
}

export function TodayAttributionTable({ rows, bookReturnEur }: Props) {
  const hasTrades = rows.some(
    (row) => row.boughtShares > 0 || row.soldShares > 0,
  );
  const [expanded, setExpanded] = useState(hasTrades);

  if (rows.length === 0) return null;

  const sortedRows = [...rows].sort(
    (a, b) => Math.abs(b.totalEur ?? 0) - Math.abs(a.totalEur ?? 0),
  );

  const attribSum = rows.reduce(
    (sum, row) => (row.totalEur != null ? sum + row.totalEur : sum),
    0,
  );
  const hasAny = rows.some((row) => row.totalEur != null);

  const topMover =
    sortedRows[0] && Math.abs(sortedRows[0].totalEur ?? 0) >= ZERO_THRESHOLD
      ? sortedRows[0]
      : null;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50"
      >
        <div className="flex items-center gap-2">
          <ChevronRightIcon
            className={`h-4 w-4 text-zinc-400 transition-transform duration-150 ${
              expanded ? "rotate-90" : ""
            }`}
          />
          <span className="text-sm font-medium text-zinc-200">
            Today by position
          </span>
          {topMover && (
            <span className="hidden text-xs text-zinc-500 sm:inline">
              · {topMover.title}{" "}
              <span
                className={`font-mono tabular-nums ${plClass(topMover.totalEur)}`}
              >
                {formatSignedEur(topMover.totalEur)}
              </span>
            </span>
          )}
        </div>

        <span
          className={`font-mono text-xs tabular-nums ${
            bookReturnEur == null
              ? "text-zinc-500"
              : bookReturnEur >= 0
                ? "text-emerald-400"
                : "text-rose-400"
          }`}
        >
          {bookReturnEur == null
            ? "—"
            : `${bookReturnEur >= 0 ? "+" : ""}${formatEur(bookReturnEur)}`}
        </span>
      </button>

      {expanded && (
        <div className="overflow-x-auto border-t border-zinc-800">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-800 text-xs uppercase tracking-wide text-zinc-400">
                <th className="px-4 py-2.5 font-medium">Position</th>
                <th className="px-4 py-2.5 font-medium text-right">
                  Overnight
                </th>
                {hasTrades && (
                  <>
                    <th className="px-4 py-2.5 font-medium text-right">
                      Bought
                    </th>
                    <th className="px-4 py-2.5 font-medium text-right">Sold</th>
                  </>
                )}
                <th className="px-4 py-2.5 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {sortedRows.map((row) => (
                <tr
                  key={row.positionId ?? row.title}
                  className="hover:bg-zinc-800/25"
                >
                  <td className="px-4 py-2.5 text-zinc-200">
                    <div className="truncate">{row.title}</div>
                    {(row.boughtShares > 0 || row.soldShares > 0) && (
                      <div className="mt-0.5 text-xs text-zinc-500">
                        {row.boughtShares > 0 && (
                          <span>
                            +{formatNumber(row.boughtShares, 4)} bought
                          </span>
                        )}
                        {row.boughtShares > 0 && row.soldShares > 0 && " · "}
                        {row.soldShares > 0 && (
                          <span>−{formatNumber(row.soldShares, 4)} sold</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono tabular-nums ${plClass(row.overnightEur)}`}
                  >
                    {formatSignedEur(row.overnightEur)}
                  </td>
                  {hasTrades && (
                    <>
                      <td
                        className={`px-4 py-2.5 text-right font-mono tabular-nums ${plClass(row.boughtTodayEur)}`}
                      >
                        {formatSignedEur(row.boughtTodayEur)}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono tabular-nums ${plClass(row.soldTodayEur)}`}
                      >
                        {formatSignedEur(row.soldTodayEur)}
                      </td>
                    </>
                  )}
                  <td
                    className={`px-4 py-2.5 text-right font-mono tabular-nums ${plClass(row.totalEur)}`}
                  >
                    {formatSignedEur(row.totalEur)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-zinc-700 bg-zinc-800/40 text-xs">
              <tr>
                <td
                  className="px-4 py-2 text-zinc-400"
                  colSpan={hasTrades ? 4 : 2}
                >
                  Attribution sum
                </td>
                <td
                  className={`px-4 py-2 text-right font-mono tabular-nums ${plClass(hasAny ? attribSum : null)}`}
                >
                  {hasAny
                    ? `${attribSum >= 0 ? "+" : ""}${formatEur(attribSum)}`
                    : "—"}
                </td>
              </tr>
              <tr>
                <td
                  className="px-4 py-2 text-zinc-400"
                  colSpan={hasTrades ? 4 : 2}
                >
                  Book return
                </td>
                <td
                  className={`px-4 py-2 text-right font-mono tabular-nums ${
                    bookReturnEur == null
                      ? "text-zinc-500"
                      : bookReturnEur >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                  }`}
                >
                  {bookReturnEur == null
                    ? "—"
                    : `${bookReturnEur >= 0 ? "+" : ""}${formatEur(bookReturnEur)}`}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
