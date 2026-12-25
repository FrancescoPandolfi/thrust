"use client";

import { Fragment, useMemo, useState } from "react";
import { CATEGORY_COLORS } from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  groupByCategory,
} from "@/lib/calculations";
import { formatEur, formatPct, formatPercentPoints } from "@/lib/format";
import type { Category } from "@/lib/schema";
import { PlusIcon } from "./icons/ActionIcons";
import { PositionAddModal } from "./PositionAddModal";
import { PositionDeleteConfirmModal } from "./PositionDeleteConfirmModal";
import { PositionEditModal } from "./PositionEditModal";
import { PositionRow } from "./PositionRow";

type Props = {
  positions: ComputedPosition[];
  totals: {
    positionsValueEur: number;
    totalLoadEur: number;
    totalPlEur: number;
    totalPlPct: number;
  };
  readOnly?: boolean;
};

type ModalState =
  | { mode: "add" }
  | { mode: "edit"; position: ComputedPosition }
  | { mode: "delete"; position: ComputedPosition }
  | null;

type SortKey = "weight" | "plPct" | "plEur";

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "weight", label: "Weight" },
  { id: "plPct", label: "P/L %" },
  { id: "plEur", label: "P/L €" },
];

function sortPositions(
  list: ComputedPosition[],
  sortBy: SortKey,
): ComputedPosition[] {
  return [...list].sort((a, b) => {
    switch (sortBy) {
      case "weight":
        return b.weightPct - a.weightPct;
      case "plPct":
        return b.plPct - a.plPct;
      case "plEur":
        return b.plEur - a.plEur;
      default: {
        const _exhaustive: never = sortBy;
        return _exhaustive;
      }
    }
  });
}

function summarizeGroup(items: ComputedPosition[]) {
  const valueEur = items.reduce((sum, p) => sum + p.valueEur, 0);
  const loadEur = items.reduce(
    (sum, p) => sum + Number.parseFloat(p.loadValueEur),
    0,
  );
  const weightPct = items.reduce((sum, p) => sum + p.weightPct, 0);
  const plEur = valueEur - loadEur;
  const plPct = loadEur > 0 ? plEur / loadEur : 0;
  return { valueEur, loadEur, weightPct, plEur, plPct };
}

export function PortfolioTable({ positions, totals, readOnly = false }: Props) {
  const [modal, setModal] = useState<ModalState>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | "all">(
    "all",
  );
  const [sortBy, setSortBy] = useState<SortKey>("weight");

  const groups = useMemo(() => groupByCategory(positions), [positions]);

  const activeCategories = useMemo(
    () => CATEGORY_ORDER.filter((cat) => (groups[cat]?.length ?? 0) > 0),
    [groups],
  );

  const visiblePositions = useMemo(() => {
    const base =
      selectedCategory === "all"
        ? positions
        : (groups[selectedCategory] ?? []);
    return sortPositions(base, sortBy);
  }, [positions, groups, selectedCategory, sortBy]);

  const footerTotals = useMemo(() => {
    if (selectedCategory === "all") {
      return {
        label: "Total portfolio",
        loadEur: totals.totalLoadEur,
        valueEur: totals.positionsValueEur,
        plEur: totals.totalPlEur,
        plPct: totals.totalPlPct,
      };
    }
    const summary = summarizeGroup(visiblePositions);
    return {
      label: `Total ${CATEGORY_LABELS[selectedCategory]}`,
      loadEur: summary.loadEur,
      valueEur: summary.valueEur,
      plEur: summary.plEur,
      plPct: summary.plPct,
    };
  }, [selectedCategory, totals, visiblePositions]);

  const footerPlPositive = footerTotals.plEur >= 0;
  const footerPlColor = footerPlPositive ? "text-emerald-400" : "text-rose-400";
  const footerPlSign = footerPlPositive ? "+" : "";

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-medium text-zinc-200">Holdings</h2>
            {activeCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
                <button
                  type="button"
                  aria-pressed={selectedCategory === "all"}
                  onClick={() => setSelectedCategory("all")}
                  className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition-colors ${
                    selectedCategory === "all"
                      ? "bg-zinc-800 text-accent"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  All
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selectedCategory === cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors ${
                      selectedCategory === cat
                        ? "bg-zinc-800 text-accent"
                        : "text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                    />
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {positions.length > 1 && (
              <div className="flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
                <span className="px-1.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Sort
                </span>
                {SORT_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={sortBy === option.id}
                    onClick={() => setSortBy(option.id)}
                    className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition-colors ${
                      sortBy === option.id
                        ? "bg-zinc-800 text-accent"
                        : "text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            {!readOnly && (
              <button
                type="button"
                onClick={() => setModal({ mode: "add" })}
                className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-zinc-950 shadow-[0_0_0_0_rgb(223_255_0/0)] transition-[filter,box-shadow,transform] hover:brightness-95 hover:shadow-[0_0_20px_-4px_rgb(223_255_0/0.55)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <PlusIcon className="h-4 w-4 transition-transform group-hover:rotate-90" />
                Add position
              </button>
            )}
          </div>
        </div>

        {positions.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">
            No positions yet.{" "}
            {readOnly
              ? "This portfolio currently has no holdings."
              : "Click Add position to start tracking your investments."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  <th className="px-4 py-3">Instrument</th>
                  <th className="px-4 py-3 text-right">Weight</th>
                  <th className="px-4 py-3 text-right">Price / Shares</th>
                  <th className="px-4 py-3 text-right">Cost basis</th>
                  <th className="px-4 py-3 text-right">Value</th>
                  <th className="px-4 py-3 text-right">P/L</th>
                  {!readOnly && (
                    <th className="px-4 py-3 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {selectedCategory === "all"
                  ? activeCategories.map((cat) => {
                      const items = sortPositions(groups[cat] ?? [], sortBy);
                      const summary = summarizeGroup(items);
                      const catPlPos = summary.plEur >= 0;
                      const catPlColor = catPlPos
                        ? "text-emerald-400/90"
                        : "text-rose-400/90";
                      const catPlSign = catPlPos ? "+" : "";

                      return (
                        <Fragment key={cat}>
                          <tr className="border-b border-zinc-800/80 bg-zinc-800/40 text-xs">
                            <td className="px-4 py-2 font-semibold uppercase tracking-wide text-zinc-300">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: CATEGORY_COLORS[cat],
                                  }}
                                />
                                {CATEGORY_LABELS[cat]}
                                <span className="font-normal text-zinc-500">
                                  ({items.length})
                                </span>
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-zinc-400">
                              {formatPercentPoints(summary.weightPct, 1)}
                            </td>
                            <td className="px-4 py-2" />
                            <td className="px-4 py-2 text-right font-mono tabular-nums text-zinc-400">
                              {formatEur(summary.loadEur)}
                            </td>
                            <td className="px-4 py-2 text-right font-mono font-medium tabular-nums text-zinc-200">
                              {formatEur(summary.valueEur)}
                            </td>
                            <td
                              className={`px-4 py-2 text-right font-mono tabular-nums ${catPlColor}`}
                            >
                              {catPlSign}
                              {formatEur(summary.plEur)}{" "}
                              <span className="opacity-80">
                                ({catPlSign}
                                {formatPct(summary.plPct)})
                              </span>
                            </td>
                            {!readOnly && <td className="px-4 py-2" />}
                          </tr>
                          {items.map((pos) => (
                            <PositionRow
                              key={pos.id}
                              position={pos}
                              onEdit={(position) =>
                                setModal({ mode: "edit", position })
                              }
                              onDelete={(position) =>
                                setModal({ mode: "delete", position })
                              }
                              readOnly={readOnly}
                            />
                          ))}
                        </Fragment>
                      );
                    })
                  : visiblePositions.map((pos) => (
                      <PositionRow
                        key={pos.id}
                        position={pos}
                        onEdit={(position) =>
                          setModal({ mode: "edit", position })
                        }
                        onDelete={(position) =>
                          setModal({ mode: "delete", position })
                        }
                        readOnly={readOnly}
                      />
                    ))}

                <tr className="border-t border-zinc-700 bg-zinc-800/60 font-semibold">
                  <td colSpan={3} className="px-4 py-3 text-zinc-200">
                    {footerTotals.label}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-zinc-200">
                    {formatEur(footerTotals.loadEur)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-zinc-100">
                    {formatEur(footerTotals.valueEur)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className={footerPlColor}>
                      {footerPlSign}
                      {formatEur(footerTotals.plEur)}
                    </div>
                    <div
                      className={`mt-0.5 text-xs font-medium ${footerPlColor} opacity-85`}
                    >
                      {footerPlSign}
                      {formatPct(footerTotals.plPct)}
                    </div>
                  </td>
                  {!readOnly && <td className="px-4 py-3" />}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!readOnly && modal?.mode === "add" && (
        <PositionAddModal onClose={() => setModal(null)} />
      )}
      {!readOnly && modal?.mode === "edit" && (
        <PositionEditModal
          position={modal.position}
          onClose={() => setModal(null)}
        />
      )}
      {!readOnly && modal?.mode === "delete" && (
        <PositionDeleteConfirmModal
          position={modal.position}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}
