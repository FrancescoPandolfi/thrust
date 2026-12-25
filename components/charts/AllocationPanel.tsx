"use client";

import { useState } from "react";
import { AllocationByTitleChart } from "@/components/charts/AllocationByTitleChart";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import { CATEGORY_LABEL_COLORS } from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import { formatPercentPoints } from "@/lib/format";

type AllocationSlice = { name: string; value: number };

type Mode = "category" | "title";

type Props = {
  allocation: AllocationSlice[];
  positions: ComputedPosition[];
};

const MODES: { id: Mode; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "category", label: "Category" },
];

export function AllocationPanel({ allocation, positions }: Props) {
  const [mode, setMode] = useState<Mode>("category");

  const coloredAllocation = allocation.map((slice) => ({
    ...slice,
    color: CATEGORY_LABEL_COLORS[slice.name],
  }));

  const topHolding =
    positions.length > 0
      ? [...positions].sort((a, b) => b.valueEur - a.valueEur)[0]
      : null;

  return (
    <aside className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-400">
          Allocation
        </h2>
        <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
          {MODES.map((item) => (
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

      <div className="mt-3 min-h-[180px] max-h-[215px] flex-1 overflow-hidden">
        {mode === "category" ? (
          <AllocationDonut data={coloredAllocation} compact embedded />
        ) : (
          <AllocationByTitleChart positions={positions} embedded />
        )}
      </div>

      {topHolding && topHolding.valueEur > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5 text-xs">
          <span className="shrink-0 text-zinc-500">Top holding</span>
          <span className="min-w-0 truncate text-right text-zinc-300">
            {topHolding.title}
            <span className="ml-1.5 font-mono tabular-nums text-zinc-500">
              ({formatPercentPoints(topHolding.weightPct, 0)})
            </span>
          </span>
        </div>
      )}
    </aside>
  );
}
