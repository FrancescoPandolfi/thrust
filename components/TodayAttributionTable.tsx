"use client";

import { formatEur, formatNumber } from "@/lib/format";
import type { TodayAttributionRow } from "@/lib/returns";

type Props = {
  rows: TodayAttributionRow[];
  bookReturnEur: number | null;
};

function plClass(value: number | null): string {
  if (value == null) return "text-zinc-500";
  return value >= 0 ? "text-emerald-400" : "text-rose-400";
}

function formatSignedEur(value: number | null): string {
  if (value == null) return "—";
  const prefix = value >= 0 ? "+" : "";
  return `${prefix}${formatEur(value)}`;
}

export function TodayAttributionTable({ rows, bookReturnEur }: Props) {
  if (rows.length === 0) return null;

  const attribSum = rows.reduce(
    (sum, row) => (row.totalEur != null ? sum + row.totalEur : sum),
    0,
  );
  const hasComplete = rows.every((row) => row.totalEur != null);
  const hasAny = rows.some((row) => row.totalEur != null);

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-medium text-zinc-200">
          Today&apos;s return by position
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Book return excludes capital you invested today. Bought-today should
          stay near zero right after a purchase; overnight is price move vs
          previous close.
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-zinc-900/80 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-medium">Position</th>
              <th className="px-3 py-2 font-medium text-right">Overnight</th>
              <th className="px-3 py-2 font-medium text-right">Bought today</th>
              <th className="px-3 py-2 font-medium text-right">Sold today</th>
              <th className="px-3 py-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {rows.map((row) => (
              <tr key={row.positionId ?? row.title} className="bg-zinc-950/40">
                <td className="px-3 py-2 text-zinc-200">
                  <div>{row.title}</div>
                  {(row.boughtShares > 0 || row.soldShares > 0) && (
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {row.boughtShares > 0 && (
                        <span>+{formatNumber(row.boughtShares, 4)} bought</span>
                      )}
                      {row.boughtShares > 0 && row.soldShares > 0 && " · "}
                      {row.soldShares > 0 && (
                        <span>−{formatNumber(row.soldShares, 4)} sold</span>
                      )}
                    </div>
                  )}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(row.overnightEur)}`}
                >
                  {formatSignedEur(row.overnightEur)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(row.boughtTodayEur)}`}
                >
                  {formatSignedEur(row.boughtTodayEur)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(row.soldTodayEur)}`}
                >
                  {formatSignedEur(row.soldTodayEur)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(row.totalEur)}`}
                >
                  {formatSignedEur(row.totalEur)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-zinc-700 bg-zinc-900/60 text-sm">
            <tr>
              <td className="px-3 py-2 text-zinc-400" colSpan={4}>
                Attribution sum
                {!hasComplete && " (partial — missing prev close on some lines)"}
              </td>
              <td
                className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(hasAny ? attribSum : null)}`}
              >
                {formatSignedEur(hasAny ? attribSum : null)}
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2 text-zinc-400" colSpan={4}>
                Book return (V_now − open − flows)
              </td>
              <td
                className={`px-3 py-2 text-right font-mono tabular-nums ${plClass(bookReturnEur)}`}
              >
                {formatSignedEur(bookReturnEur)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
