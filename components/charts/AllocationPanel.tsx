"use client";

import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { AllocationByTitleChart } from "@/components/charts/AllocationByTitleChart";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import {
  CATEGORY_COLORS,
  CATEGORY_LABEL_COLORS,
} from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import { getCategoryLabel } from "@/lib/i18n";
import type { Category } from "@/lib/schema";

type AllocationSlice = { category?: Category; name: string; value: number };

type Mode = "category" | "title";

type Props = {
  allocation: AllocationSlice[];
  positions: ComputedPosition[];
};

export function AllocationPanel({ allocation, positions }: Props) {
  const { locale, t } = useI18n();
  const [mode, setMode] = useState<Mode>("title");

  const modes: { id: Mode; label: string }[] = [
    { id: "title", label: t.portfolio.titleMode },
    { id: "category", label: t.portfolio.categoryMode },
  ];

  const coloredAllocation = allocation.map((slice) => ({
    ...slice,
    name: slice.category
      ? getCategoryLabel(slice.category, locale)
      : slice.name,
    color:
      (slice.category ? CATEGORY_COLORS[slice.category] : undefined) ??
      CATEGORY_LABEL_COLORS[slice.name],
  }));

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

      <div className="mt-3 min-h-[170px] max-h-[205px] flex-1 overflow-hidden">
        {mode === "category" ? (
          <AllocationDonut data={coloredAllocation} compact embedded />
        ) : (
          <AllocationByTitleChart positions={positions} embedded />
        )}
      </div>
    </aside>
  );
}
