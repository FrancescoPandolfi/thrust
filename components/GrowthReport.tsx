import { Fragment } from "react";
import { formatDate, formatEur, formatMonthYear, formatPct } from "@/lib/format";
import type { GrowthRow, GrowthYear } from "@/lib/returns";

type Props = {
  years: GrowthYear[];
};

export function signed(value: number, format: (value: number) => string): string {
  return `${value >= 0 ? "+" : ""}${format(value)}`;
}

export function gainClass(value: number): string {
  return value >= 0 ? "text-emerald-400" : "text-rose-400";
}

function GrowthCells({ row }: { row: GrowthRow }) {
  const cell = "px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap";
  return (
    <>
      <td className={`${cell} text-zinc-400`}>{formatEur(row.startValueEur)}</td>
      <td className={`${cell} text-zinc-200`}>{formatEur(row.endValueEur)}</td>
      <td className={`${cell} ${gainClass(row.growthEur)}`}>
        {signed(row.growthEur, formatEur)}
      </td>
      <td className={`${cell} ${gainClass(row.growthEur)}`}>
        {row.growthPct == null ? "—" : signed(row.growthPct, formatPct)}
      </td>
      <td className={`${cell} text-zinc-300`}>
        {signed(row.netFlowEur, formatEur)}
      </td>
      <td className={`${cell} ${gainClass(row.marketEur)}`}>
        {signed(row.marketEur, formatEur)}
        <span className="ml-2 text-xs">({signed(row.marketPct, formatPct)})</span>
      </td>
    </>
  );
}

export function GrowthReport({ years }: Props) {
  if (years.length === 0) return null;

  const firstDate = years[years.length - 1].startDate;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h2 className="text-sm font-medium text-zinc-200">
          Monthly and yearly growth
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Investments only, tracked since {formatDate(firstDate)}. Growth = net
          deposits + market return. The current month and year run to now.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-left text-xs uppercase tracking-wide text-zinc-400">
              <th className="px-4 py-3">Period</th>
              <th className="px-4 py-3 text-right">Start value</th>
              <th className="px-4 py-3 text-right">End value</th>
              <th className="px-4 py-3 text-right">Growth €</th>
              <th className="px-4 py-3 text-right">Growth %</th>
              <th className="px-4 py-3 text-right">Net deposits</th>
              <th className="px-4 py-3 text-right">Market return</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <Fragment key={year.period}>
                <tr className="border-b border-zinc-700 bg-zinc-800/60 font-semibold">
                  <td className="px-4 py-2.5 font-mono text-zinc-100">
                    {year.period}
                  </td>
                  <GrowthCells row={year} />
                </tr>
                {year.months.map((month) => (
                  <tr key={month.period} className="border-b border-zinc-800/60">
                    <td className="py-2.5 pl-8 pr-4 font-mono whitespace-nowrap text-zinc-300">
                      {formatMonthYear(`${month.period}-01`)}
                    </td>
                    <GrowthCells row={month} />
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
