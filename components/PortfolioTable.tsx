"use client";

import { Fragment, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { CATEGORY_COLORS } from "@/components/charts/chartTheme";
import type { ComputedPosition } from "@/lib/calculations";
import { CATEGORY_ORDER, groupByCategory } from "@/lib/calculations";
import { formatEur, formatPct, formatPercentPoints } from "@/lib/format";
import { getCategoryLabel } from "@/lib/i18n";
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

function summarizeGroup(items: ComputedPosition[]) {
  const valueEur = items.reduce((sum, p) => sum + p.valueEur, 0);
  const loadEur = items.reduce(
    (sum, p) => sum + Number.parseFloat(p.loadValueEur),
    0,
  );
  const weightPct = items.reduce((sum, p) => sum + p.weightPct, 0);
  const plEur = valueEur - loadEur;
  const plPct = loadEur > 0 ? plEur / loadEur : 0;
  return { valueEur, weightPct, plEur, plPct };
}

export function PortfolioTable({ positions, totals, readOnly = false }: Props) {
  const { locale, t } = useI18n();
  const [modal, setModal] = useState<ModalState>(null);

  const groups = groupByCategory(positions);
  for (const cat of CATEGORY_ORDER) {
    groups[cat]?.sort((a, b) => b.weightPct - a.weightPct);
  }

  const totalPlPositive = totals.totalPlEur >= 0;
  const totalPlColor = totalPlPositive ? "text-emerald-400" : "text-rose-400";
  const totalPlSign = totalPlPositive ? "+" : "";

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
          <h2 className="text-sm font-medium text-zinc-200">
            {t.portfolio.holdings}
          </h2>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setModal({ mode: "add" })}
              className="group inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-zinc-950 shadow-[0_0_0_0_rgb(223_255_0/0)] transition-[filter,box-shadow,transform] hover:brightness-95 hover:shadow-[0_0_20px_-4px_rgb(223_255_0/0.55)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <PlusIcon className="h-4 w-4 transition-transform group-hover:rotate-90" />
              {t.portfolio.addPosition}
            </button>
          )}
        </div>

        {positions.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">
            {t.portfolio.noPositionsTable}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-left text-xs font-medium uppercase tracking-wide text-zinc-400">
                  <th className="px-4 py-3">{t.portfolio.instrument}</th>
                  <th className="px-4 py-3 text-right">{t.portfolio.weight}</th>
                  <th className="px-4 py-3 text-right">
                    {t.portfolio.priceShares}
                  </th>
                  <th className="px-4 py-3 text-right">{t.portfolio.cost}</th>
                  <th className="px-4 py-3 text-right">{t.portfolio.value}</th>
                  <th className="px-4 py-3 text-right">{t.portfolio.pl}</th>
                  {!readOnly && (
                    <th className="px-4 py-3 text-right">
                      <span className="sr-only">{t.common.actions}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {CATEGORY_ORDER.map((cat) => {
                  const items = groups[cat];
                  if (!items?.length) return null;
                  const summary = summarizeGroup(items);
                  const catPlPos = summary.plEur >= 0;
                  const catPlColor = catPlPos
                    ? "text-emerald-400/90"
                    : "text-rose-400/90";
                  const catPlSign = catPlPos ? "+" : "";

                  return (
                    <Fragment key={cat}>
                      <tr className="border-b border-zinc-800/80 bg-zinc-800/35 text-xs">
                        <td className="px-4 py-2 font-semibold uppercase tracking-wide text-zinc-300">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                            />
                            {getCategoryLabel(cat, locale)}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums text-zinc-400">
                          {formatPercentPoints(summary.weightPct, 1)}
                        </td>
                        <td className="px-4 py-2" colSpan={2} />
                        <td className="px-4 py-2 text-right font-mono font-medium tabular-nums text-zinc-200">
                          {formatEur(summary.valueEur)}
                        </td>
                        <td
                          className={`px-4 py-2 text-right font-mono tabular-nums ${catPlColor}`}
                        >
                          {catPlSign}
                          {formatEur(summary.plEur)}{" "}
                          <span className="opacity-75">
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
                })}

                <tr className="border-t border-zinc-700 bg-zinc-800/60 font-semibold">
                  <td colSpan={3} className="px-4 py-3 text-zinc-200">
                    {t.common.total}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-zinc-200">
                    {formatEur(totals.totalLoadEur)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-zinc-100">
                    {formatEur(totals.positionsValueEur)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <div className={totalPlColor}>
                      {totalPlSign}
                      {formatEur(totals.totalPlEur)}
                    </div>
                    <div
                      className={`mt-0.5 text-xs font-medium ${totalPlColor} opacity-80`}
                    >
                      {totalPlSign}
                      {formatPct(totals.totalPlPct)}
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
