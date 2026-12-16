"use client";

import { PortfolioAreaChart } from "@/components/charts/PortfolioAreaChart";
import { ReturnsSummary } from "@/components/ReturnsSummary";
import { TodayAttributionTable } from "@/components/TodayAttributionTable";
import type { TodayAttributionRow } from "@/lib/returns";

type TodaySummary = {
  date: string;
  startValueEur: number | null;
  endValueEur: number | null;
  returnEur: number | null;
  returnPct: number | null;
  inProgress: boolean;
  openingSource?: "snapshot" | null;
  netFlowEur?: number;
  attribution?: TodayAttributionRow[];
};

type Props = {
  today: TodaySummary;
  chart: { date: string; positionsValueEur: number }[];
};

export function ReturnsOverview({ today, chart }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_min(100%,360px)] xl:grid-cols-[minmax(0,1fr)_420px] lg:items-stretch">
        <ReturnsSummary {...today} />
        <PortfolioAreaChart data={chart} compact title="Positions value" />
      </div>
      {today.attribution && today.attribution.length > 0 && (
        <TodayAttributionTable
          rows={today.attribution}
          bookReturnEur={today.returnEur}
        />
      )}
    </div>
  );
}
