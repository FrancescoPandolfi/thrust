"use client";

import { Fragment, useState } from "react";
import { gainClass, signed } from "@/components/GrowthReport";
import { ChevronRightIcon } from "@/components/icons/ActionIcons";
import { formatDate, formatEur, formatMonthYear, formatPct } from "@/lib/format";
import type {
  NetWorthGrowthRow,
  NetWorthGrowthYear,
  NetWorthIncludes,
} from "@/lib/net-worth-calc";

type Props = {
  years: NetWorthGrowthYear[];
  includes: NetWorthIncludes;
  earliestPortfolioDate?: string | null;
};

const ZERO_THRESHOLD = 0.005;

function DeltaCell({ value }: { value: number }) {
  const cell = "px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap";
  if (Math.abs(value) < ZERO_THRESHOLD) {
    return <td className={`${cell} text-zinc-600`}>—</td>;
  }
  const color = value > 0 ? "text-emerald-400/85" : "text-rose-400/85";
  return <td className={`${cell} ${color}`}>{signed(value, formatEur)}</td>;
}

function Cells({
  row,
  includes,
}: {
  row: NetWorthGrowthRow;
  includes: NetWorthIncludes;
}) {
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
      <DeltaCell value={row.change.positionsEur} />
      {includes.cash && <DeltaCell value={row.change.cashEur} />}
      {includes.realEstate && <DeltaCell value={row.change.realEstateEur} />}
    </>
  );
}

export function NetWorthGrowthReport({
  years,
  includes,
  earliestPortfolioDate = null,
}: Props) {
  const [expandedYears, setExpandedYears] = useState<Set<string>>(
    () => new Set(years.length > 0 ? [years[0].period] : []),
  );

  if (years.length === 0) return null;

  const firstDate = years[years.length - 1].startDate;
  const allExpanded =
    years.length > 0 && years.every((year) => expandedYears.has(year.period));

  const toggleYear = (period: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(period)) {
        next.delete(period);
      } else {
        next.add(period);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setExpandedYears(new Set());
    } else {
      setExpandedYears(new Set(years.map((year) => year.period)));
    }
  };

  const extraParts = [
    includes.cash ? "cash" : null,
    includes.realEstate ? "real estate" : null,
  ].filter((part): part is string => part !== null);

  const scopeLabel =
    extraParts.length === 0
      ? "Selected portfolios only"
      : `Selected portfolios plus ${extraParts.join(" and ")}`;

  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-200">
            Monthly and yearly net worth growth
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            {scopeLabel}, tracked since {formatDate(firstDate)}. The current
            month and year run to now.
            {(includes.cash || includes.realEstate) &&
              earliestPortfolioDate &&
              earliestPortfolioDate < firstDate && (
                <>
                  {" "}
                  Hide cash and real estate to view portfolio history since{" "}
                  {formatDate(earliestPortfolioDate)}.
                </>
              )}
          </p>
        </div>
        {years.length > 1 && (
          <button
            type="button"
            onClick={toggleAll}
            className="cursor-pointer rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            {allExpanded ? "Collapse all" : "Expand all"}
          </button>
        )}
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
              {includes.cash && <th className="px-4 py-3 text-right">Cash Δ</th>}
              {includes.realEstate && (
                <th className="px-4 py-3 text-right">Real estate Δ</th>
              )}
            </tr>
          </thead>
          <tbody>
            {years.map((year) => {
              const isExpanded = expandedYears.has(year.period);
              return (
                <Fragment key={year.period}>
                  <tr className="border-b border-zinc-700 bg-zinc-800/60 font-semibold transition-colors hover:bg-zinc-800/80">
                    <td className="px-4 py-2.5 font-mono text-zinc-100">
                      <button
                        type="button"
                        onClick={() => toggleYear(year.period)}
                        aria-expanded={isExpanded}
                        className="inline-flex cursor-pointer items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 rounded"
                      >
                        <ChevronRightIcon
                          className={`h-4 w-4 text-zinc-400 transition-transform duration-150 ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                        <span>{year.period}</span>
                        {!isExpanded && year.months.length > 0 && (
                          <span className="font-sans text-[11px] font-normal text-zinc-500">
                            {year.months.length}{" "}
                            {year.months.length === 1 ? "mo" : "mos"}
                          </span>
                        )}
                      </button>
                    </td>
                    <Cells row={year} includes={includes} />
                  </tr>
                  {isExpanded &&
                    year.months.map((month) => (
                      <tr
                        key={month.period}
                        className="border-b border-zinc-800/60 hover:bg-zinc-800/20"
                      >
                        <td className="py-2.5 pl-10 pr-4 font-mono whitespace-nowrap text-zinc-300">
                          {formatMonthYear(`${month.period}-01`)}
                        </td>
                        <Cells row={month} includes={includes} />
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
