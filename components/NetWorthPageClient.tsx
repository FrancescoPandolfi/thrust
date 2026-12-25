"use client";

import { useEffect, useMemo, useState } from "react";
import { CashSection } from "@/components/CashSection";
import { NetWorthHistoryChart } from "@/components/charts/NetWorthHistoryChart";
import { NetWorthGrowthReport } from "@/components/NetWorthGrowthReport";
import { NetWorthOverview } from "@/components/NetWorthOverview";
import { RealEstateSection } from "@/components/RealEstateSection";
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
import type { CashBalance, RealEstateAsset } from "@/lib/schema";

const STORAGE_KEY = "thrust:net-worth-includes";

type RangeId = "1M" | "3M" | "6M" | "1Y" | "All";

const RANGES: { id: RangeId; days: number | null }[] = [
  { id: "1M", days: 30 },
  { id: "3M", days: 90 },
  { id: "6M", days: 180 },
  { id: "1Y", days: 365 },
  { id: "All", days: null },
];

type AllocationSlice = { name: string; value: number };

type Props = {
  positionsValueEur: number;
  cashValueEur: number;
  realEstateValueEur: number;
  totalPlEur: number;
  totalPlPct: number;
  portfolioAllocation: AllocationSlice[];
  cash: CashBalance[];
  realEstate: RealEstateAsset[];
  points: NetWorthSnapshotPoint[];
  todayDate: string;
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
  totalPlEur,
  totalPlPct,
  portfolioAllocation,
  cash,
  realEstate,
  points,
  todayDate,
  readOnly,
}: Props) {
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

  const activePoints = useMemo(
    () => filterPointsForIncludes(points, includes),
    [points, includes],
  );

  const earliestPortfolioDate = points[0]?.date ?? null;

  const growth = useMemo(
    () => buildNetWorthGrowth(activePoints, live, includes),
    [activePoints, live, includes],
  );

  const currentYearGrowth = growth[0] ?? null;
  const currentMonthGrowth = growth[0]?.months[0] ?? null;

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

    const activeRange = RANGES.find((item) => item.id === range);
    if (!activeRange?.days) return merged;

    const cutoff = formatIsoDate(
      subDays(parseIsoDate(todayDate), activeRange.days),
    );
    return merged.filter((point) => point.date >= cutoff);
  }, [activePoints, todayDate, live, range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-100">Net Worth</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Cash and real estate are personal — they stay the same when you
            switch portfolios.
          </p>
        </div>

        {activePoints.length > 0 && (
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
                {item.id}
              </button>
            ))}
          </div>
        )}
      </div>

      <NetWorthOverview
        positionsValueEur={positionsValueEur}
        cashValueEur={cashValueEur}
        realEstateValueEur={realEstateValueEur}
        totalPlEur={totalPlEur}
        totalPlPct={totalPlPct}
        cashCount={cash.length}
        realEstateCount={realEstate.length}
        portfolioAllocation={portfolioAllocation}
        includes={includes}
        onIncludesChange={handleIncludesChange}
        currentMonthGrowth={currentMonthGrowth}
        currentYearGrowth={currentYearGrowth}
      />

      <NetWorthHistoryChart
        points={chartPoints}
        includes={includes}
        rangeLabel={range}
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

      <NetWorthGrowthReport
        years={growth}
        includes={includes}
        earliestPortfolioDate={earliestPortfolioDate}
      />
    </div>
  );
}
