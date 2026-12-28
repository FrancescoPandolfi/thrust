"use client";

import { useEffect, useMemo, useState } from "react";
import { CashSection } from "@/components/CashSection";
import { EarningsSection } from "@/components/EarningsSection";
import { useI18n } from "@/components/I18nProvider";
import { NetWorthOverview } from "@/components/NetWorthOverview";
import { RealEstateSection } from "@/components/RealEstateSection";
import { NetWorthAllocationPanel } from "@/components/charts/NetWorthAllocationPanel";
import { NetWorthHistoryChart } from "@/components/charts/NetWorthHistoryChart";
import { formatIsoDate, parseIsoDate, subDays } from "@/lib/dates";
import {
  buildNetWorthGrowth,
  DEFAULT_NET_WORTH_INCLUDES,
  filterPointsForIncludes,
  totalNetWorthEur,
  type NetWorthIncludes,
  type NetWorthParts,
  type NetWorthPoint,
  type NetWorthSnapshotPoint,
} from "@/lib/net-worth-calc";
import type { DailyReturnRow, GrowthYear } from "@/lib/returns";
import {
  aggregateMonthlyRows,
  aggregateWeeklyRows,
  aggregateYearlyRows,
  buildAnalyticsFromSteps,
  getCurrentPeriodSummaries,
  mergeDailyWithToday,
  type LiveDayInput,
} from "@/lib/returns-analytics";
import type { CashBalance, Category, RealEstateAsset } from "@/lib/schema";

const STORAGE_KEY = "thrust:net-worth-includes";

type RangeId = "1M" | "3M" | "6M" | "1Y" | "All";

const RANGES: { id: RangeId; days: number | null }[] = [
  { id: "1M", days: 30 },
  { id: "3M", days: 90 },
  { id: "6M", days: 180 },
  { id: "1Y", days: 365 },
  { id: "All", days: null },
];

type Props = {
  positionsValueEur: number;
  cashValueEur: number;
  realEstateValueEur: number;
  portfolioAllocation: { category?: Category; name: string; value: number }[];
  cash: CashBalance[];
  realEstate: RealEstateAsset[];
  points: NetWorthSnapshotPoint[];
  todayDate: string;
  today: LiveDayInput;
  daily: DailyReturnRow[];
  investmentGrowth: GrowthYear[];
  readOnly: boolean;
};

function loadIncludes(): NetWorthIncludes {
  if (typeof window === "undefined") {
    return DEFAULT_NET_WORTH_INCLUDES;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NET_WORTH_INCLUDES;
    const parsed = JSON.parse(raw) as Partial<NetWorthIncludes>;
    return {
      cash: parsed.cash ?? true,
      realEstate: parsed.realEstate ?? true,
    };
  } catch {
    return DEFAULT_NET_WORTH_INCLUDES;
  }
}

export function NetWorthPageClient({
  positionsValueEur,
  cashValueEur,
  realEstateValueEur,
  portfolioAllocation,
  cash,
  realEstate,
  points,
  todayDate,
  today,
  daily,
  investmentGrowth,
  readOnly,
}: Props) {
  const { t } = useI18n();
  const [includes, setIncludes] = useState<NetWorthIncludes>(
    DEFAULT_NET_WORTH_INCLUDES,
  );
  const [range, setRange] = useState<RangeId>("All");

  useEffect(() => {
    setIncludes(loadIncludes());
  }, []);

  const handleIncludesChange = (next: NetWorthIncludes) => {
    setIncludes(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy mode errors.
    }
  };

  const live = useMemo<NetWorthParts>(
    () => ({
      positionsEur: positionsValueEur,
      cashEur: cashValueEur,
      realEstateEur: realEstateValueEur,
    }),
    [positionsValueEur, cashValueEur, realEstateValueEur],
  );

  const netWorthEur = totalNetWorthEur(live, includes);

  const cutoffDate = useMemo(() => {
    const activeRange = RANGES.find((item) => item.id === range);
    if (!activeRange?.days) return null;
    return formatIsoDate(subDays(parseIsoDate(todayDate), activeRange.days));
  }, [range, todayDate]);

  const activePoints = useMemo(
    () => filterPointsForIncludes(points, includes),
    [points, includes],
  );

  const netWorthGrowth = useMemo(
    () => buildNetWorthGrowth(activePoints, live, includes),
    [activePoints, live, includes],
  );
  const currentMonthGrowth = netWorthGrowth[0]?.months[0] ?? null;

  const chartPoints = useMemo(() => {
    if (activePoints.length === 0) return [];

    const byDate = new Map<string, NetWorthPoint>();
    for (const point of activePoints) {
      byDate.set(point.date, point);
    }
    byDate.set(todayDate, { date: todayDate, ...live });

    const merged = [...byDate.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    if (!cutoffDate) return merged;
    return merged.filter((point) => point.date >= cutoffDate);
  }, [activePoints, todayDate, live, cutoffDate]);

  const allDailySteps = useMemo(
    () => mergeDailyWithToday(daily, today),
    [daily, today],
  );

  const rangedSteps = useMemo(() => {
    if (!cutoffDate) return allDailySteps;
    return allDailySteps.filter((row) => row.date >= cutoffDate);
  }, [allDailySteps, cutoffDate]);

  const rangedDailyDesc = useMemo(
    () => [...rangedSteps].sort((a, b) => b.date.localeCompare(a.date)),
    [rangedSteps],
  );

  const weekly = useMemo(() => aggregateWeeklyRows(rangedSteps), [rangedSteps]);
  const monthly = useMemo(
    () => aggregateMonthlyRows(rangedSteps),
    [rangedSteps],
  );
  const yearly = useMemo(
    () => aggregateYearlyRows(allDailySteps),
    [allDailySteps],
  );

  const summaries = useMemo(
    () => getCurrentPeriodSummaries(allDailySteps, today),
    [allDailySteps, today],
  );

  const analytics = useMemo(
    () => buildAnalyticsFromSteps(rangedSteps),
    [rangedSteps],
  );

  const hasAnyHistory = activePoints.length > 0 || allDailySteps.length > 0;
  const rangeDisplayLabel =
    range === "All" ? t.netWorth.rangeAll : range;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-zinc-100">
          {t.netWorth.title}
        </h1>

        {hasAnyHistory && (
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
            {RANGES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={range === item.id}
                onClick={() => setRange(item.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  range === item.id
                    ? "bg-zinc-800 text-accent"
                    : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                }`}
              >
                {item.id === "All" ? t.netWorth.rangeAll : item.id}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_270px] xl:grid-cols-[minmax(0,1fr)_290px] lg:items-stretch">
        <NetWorthOverview
          positionsValueEur={positionsValueEur}
          cashValueEur={cashValueEur}
          realEstateValueEur={realEstateValueEur}
          includes={includes}
          onIncludesChange={handleIncludesChange}
          currentMonthGrowth={currentMonthGrowth}
        />

        <NetWorthAllocationPanel
          positionsValueEur={positionsValueEur}
          cashValueEur={cashValueEur}
          realEstateValueEur={realEstateValueEur}
          portfolioAllocation={portfolioAllocation}
          includes={includes}
        />
      </div>

      <NetWorthHistoryChart
        points={chartPoints}
        returnSeries={analytics.series}
        totalMarketEur={analytics.totalMarketEur}
        includes={includes}
        rangeLabel={rangeDisplayLabel}
      />

      <EarningsSection
        summaries={summaries}
        todayInProgress={today.inProgress}
        analytics={analytics}
        daily={rangedDailyDesc}
        weekly={weekly}
        monthly={monthly}
        yearly={yearly}
        growth={investmentGrowth}
        rangeLabel={rangeDisplayLabel}
      />

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <CashSection
          balances={cash}
          cashValueEur={cashValueEur}
          netWorthEur={netWorthEur}
          excluded={!includes.cash}
          readOnly={readOnly}
        />
        <RealEstateSection
          assets={realEstate}
          realEstateValueEur={realEstateValueEur}
          netWorthEur={netWorthEur}
          excluded={!includes.realEstate}
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}
