"use client";

import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import {
  CATEGORY_COLORS,
  CATEGORY_LABEL_COLORS,
  NET_WORTH_COLORS,
} from "@/components/charts/chartTheme";
import { getCategoryLabel } from "@/lib/i18n";
import type { NetWorthIncludes } from "@/lib/net-worth-calc";
import type { Category } from "@/lib/schema";

type PortfolioAllocationSlice = {
  category?: Category;
  name: string;
  value: number;
};

type Mode = "pillars" | "breakdown";

type Props = {
  positionsValueEur: number;
  cashValueEur: number;
  realEstateValueEur: number;
  portfolioAllocation: PortfolioAllocationSlice[];
  includes: NetWorthIncludes;
};

const BREAKDOWN_REAL_ESTATE_COLOR = "#fb7185";

export function NetWorthAllocationPanel({
  positionsValueEur,
  cashValueEur,
  realEstateValueEur,
  portfolioAllocation,
  includes,
}: Props) {
  const { locale, t } = useI18n();
  const [mode, setMode] = useState<Mode>("breakdown");

  const modes: { id: Mode; label: string }[] = [
    { id: "breakdown", label: t.netWorth.breakdownMode },
    { id: "pillars", label: t.netWorth.pillarsMode },
  ];

  const pillarSlices = [
    {
      name: t.netWorth.portfolio,
      value: positionsValueEur,
      color: NET_WORTH_COLORS.portfolio,
    },
    ...(includes.cash
      ? [
          {
            name: t.netWorth.liquidity,
            value: cashValueEur,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate
      ? [
          {
            name: t.netWorth.realEstate,
            value: realEstateValueEur,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ].filter((slice) => slice.value > 0);

  const hasCrypto = portfolioAllocation.some(
    (slice) => slice.category === "crypto" && slice.value > 0,
  );

  const breakdownSlices = [
    ...portfolioAllocation
      .filter((slice) => slice.value > 0)
      .map((slice) => ({
        name: slice.category
          ? getCategoryLabel(slice.category, locale)
          : slice.name,
        value: slice.value,
        color:
          (slice.category ? CATEGORY_COLORS[slice.category] : undefined) ??
          CATEGORY_LABEL_COLORS[slice.name],
      })),
    ...(includes.cash && cashValueEur > 0
      ? [
          {
            name: t.netWorth.liquidity,
            value: cashValueEur,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate && realEstateValueEur > 0
      ? [
          {
            name: t.netWorth.realEstate,
            value: realEstateValueEur,
            color: hasCrypto
              ? BREAKDOWN_REAL_ESTATE_COLOR
              : NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ].sort((a, b) => b.value - a.value);

  const data = mode === "pillars" ? pillarSlices : breakdownSlices;

  return (
    <aside className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-400">
          {t.portfolio.allocation}
        </h2>
        <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
          {modes.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              onClick={() => setMode(item.id)}
              className={`cursor-pointer rounded px-2 py-1 text-[10px] font-medium uppercase tracking-wide transition-colors ${
                mode === item.id
                  ? "bg-zinc-800 text-accent"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 min-h-[170px] flex-1">
        <AllocationDonut data={data} compact embedded />
      </div>
    </aside>
  );
}
