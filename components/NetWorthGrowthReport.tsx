import { Fragment } from "react";
import { gainClass, signed } from "@/components/GrowthReport";
import { formatDate, formatEur, formatMonthYear, formatPct } from "@/lib/format";
import type {
  NetWorthGrowthRow,
  NetWorthGrowthYear,
} from "@/lib/net-worth-growth";

type Props = {
  years: NetWorthGrowthYear[];
};

function Cells({ row }: { row: NetWorthGrowthRow }) {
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
        {signed(row.change.positionsEur, formatEur)}
      </td>
      <td className={`${cell} text-zinc-300`}>
        {signed(row.change.cashEur, formatEur)}
      </td>
      <td className={`${cell} text-zinc-300`}>
        {signed(row.change.realEstateEur, formatEur)}
      </td>
    </>
  );
}

export function NetWorthGrowthReport({ years }: Props) {
  if (years.length === 0) return null;

  const firstDate = years[years.length - 1].startDate;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <div className="border-b border-zinc-800 px-4 py-3">
        <h2 className="text-sm font-medium text-zinc-200">
          Monthly and yearly net worth growth
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Selected portfolios plus all cash and real estate, tracked since{" "}
          {formatDate(firstDate)}. The current month and year run to now.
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
              <th className="px-4 py-3 text-right">Portfolio Δ</th>
              <th className="px-4 py-3 text-right">Cash Δ</th>
              <th className="px-4 py-3 text-right">Real estate Δ</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <Fragment key={year.period}>
                <tr className="border-b border-zinc-700 bg-zinc-800/60 font-semibold">
                  <td className="px-4 py-2.5 font-mono text-zinc-100">
                    {year.period}
                  </td>
                  <Cells row={year} />
                </tr>
                {year.months.map((month) => (
                  <tr key={month.period} className="border-b border-zinc-800/60">
                    <td className="py-2.5 pl-8 pr-4 font-mono whitespace-nowrap text-zinc-300">
                      {formatMonthYear(`${month.period}-01`)}
                    </td>
                    <Cells row={month} />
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
