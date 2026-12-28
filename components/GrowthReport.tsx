"use client";

import { Fragment, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { ChevronRightIcon } from "@/components/icons/ActionIcons";
import { formatDate, formatEur, formatMonthYear, formatPct } from "@/lib/format";
import type { GrowthRow, GrowthYear } from "@/lib/returns";

type Props = {
  years: GrowthYear[];
  embedded?: boolean;
};

const ZERO_THRESHOLD = 0.005;

export function signed(value: number, format: (value: number) => string): string {
  return `${value >= 0 ? "+" : ""}${format(value)}`;
}

export function gainClass(value: number): string {
  return value >= 0 ? "text-emerald-400" : "text-rose-400";
}

function GrowthCells({ row }: { row: GrowthRow }) {
  const cell = "px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap";
  const hasFlow = Math.abs(row.netFlowEur) >= ZERO_THRESHOLD;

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
      <td className={`${cell} ${hasFlow ? "text-zinc-300" : "text-zinc-600"}`}>
        {hasFlow ? signed(row.netFlowEur, formatEur) : "—"}
      </td>
      <td className={`${cell} ${gainClass(row.marketEur)}`}>
        {signed(row.marketEur, formatEur)}
        <span className="ml-2 text-xs">
          ({signed(row.marketPct, formatPct)})
        </span>
      </td>
    </>
  );
}

export function GrowthReport({ years, embedded = false }: Props) {
  const { t } = useI18n();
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

  return (
    <section
      className={
        embedded
          ? ""
          : "overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-zinc-200">
            {t.earnings.monthlyYearlyGrowth}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            {t.earnings.investmentsOnlySince(formatDate(firstDate))}
          </p>
        </div>
        {years.length > 1 && (
          <button
            type="button"
            onClick={toggleAll}
            className="cursor-pointer rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            {allExpanded ? t.earnings.collapseAll : t.earnings.expandAll}
          </button>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-800 text-left text-xs uppercase tracking-wide text-zinc-400">
              <th className="px-4 py-3">{t.earnings.period}</th>
              <th className="px-4 py-3 text-right">{t.earnings.startValue}</th>
              <th className="px-4 py-3 text-right">{t.earnings.endValue}</th>
              <th className="px-4 py-3 text-right">{t.earnings.growthEur}</th>
              <th className="px-4 py-3 text-right">{t.earnings.growthPct}</th>
              <th className="px-4 py-3 text-right">{t.earnings.netDeposits}</th>
              <th className="px-4 py-3 text-right">{t.earnings.marketReturn}</th>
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
                        className="inline-flex cursor-pointer items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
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
                            {year.months.length === 1
                              ? t.earnings.monthSingle
                              : t.earnings.monthPlural}
                          </span>
                        )}
                      </button>
                    </td>
                    <GrowthCells row={year} />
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
                        <GrowthCells row={month} />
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
