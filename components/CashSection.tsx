"use client";

import { useState } from "react";
import { NET_WORTH_COLORS } from "@/components/charts/chartTheme";
import { formatDate, formatEur, formatPercentPoints } from "@/lib/format";
import type { CashBalance } from "@/lib/schema";
import { CashBalanceModal } from "./CashBalanceModal";
import { CashDeleteConfirmModal } from "./CashDeleteConfirmModal";
import { DeleteIconButton, EditIconButton } from "./icons/ActionButtons";
import { PlusIcon } from "./icons/ActionIcons";

type Props = {
  balances: CashBalance[];
  cashValueEur: number;
  netWorthEur: number;
  excluded?: boolean;
  readOnly?: boolean;
};

type ModalState =
  | { mode: "add" }
  | { mode: "edit"; balance: CashBalance }
  | { mode: "delete"; balance: CashBalance }
  | null;

export function CashSection({
  balances,
  cashValueEur,
  netWorthEur,
  excluded = false,
  readOnly = false,
}: Props) {
  const [modal, setModal] = useState<ModalState>(null);

  const sortedBalances = [...balances].sort(
    (a, b) => Number.parseFloat(b.amountEur) - Number.parseFloat(a.amountEur),
  );
  const shareOfNetWorth =
    !excluded && netWorthEur > 0 ? (cashValueEur / netWorthEur) * 100 : null;

  return (
    <>
      <section
        className={`overflow-hidden rounded-xl border bg-zinc-900 transition-[opacity,border-color] ${
          excluded ? "border-zinc-800/60 opacity-75" : "border-zinc-800"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: NET_WORTH_COLORS.cash }}
              />
              <h2 className="text-sm font-medium text-zinc-200">Cash</h2>
              {excluded && (
                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-400">
                  Excluded
                </span>
              )}
            </div>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-zinc-400">
              {formatEur(cashValueEur)}
              {shareOfNetWorth != null && (
                <span className="ml-1.5 font-sans text-zinc-500">
                  · {formatPercentPoints(shareOfNetWorth)} of net worth
                </span>
              )}
            </p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setModal({ mode: "add" })}
              className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-zinc-950 shadow-[0_0_0_0_rgb(223_255_0/0)] transition-[filter,box-shadow,transform] hover:brightness-95 hover:shadow-[0_0_20px_-4px_rgb(223_255_0/0.55)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <PlusIcon className="h-4 w-4 transition-transform group-hover:rotate-90" />
              Add balance
            </button>
          )}
        </div>

        {sortedBalances.length === 0 ? (
          <p className="px-4 py-6 text-sm text-zinc-500">
            No cash balances yet. Add your bank accounts or cash holdings to
            include them in your net worth.
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {sortedBalances.map((balance) => {
              const amount = Number.parseFloat(balance.amountEur);
              const shareOfCategory =
                cashValueEur > 0 ? (amount / cashValueEur) * 100 : 0;
              const rowNetWorthPct =
                !excluded && netWorthEur > 0
                  ? (amount / netWorthEur) * 100
                  : null;

              return (
                <div
                  key={balance.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-zinc-800/30"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-200">
                      {balance.label}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1 w-16 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, Math.max(0, shareOfCategory))}%`,
                            backgroundColor: NET_WORTH_COLORS.cash,
                            opacity: 0.75,
                          }}
                        />
                      </div>
                      <span className="text-xs text-zinc-500">
                        Updated {formatDate(balance.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-medium tabular-nums text-zinc-100">
                      {formatEur(amount)}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-zinc-500">
                      {rowNetWorthPct != null
                        ? `${formatPercentPoints(rowNetWorthPct)} NW`
                        : formatPercentPoints(shareOfCategory)}
                    </p>
                  </div>

                  {!readOnly && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <EditIconButton
                        label={`Edit ${balance.label}`}
                        onClick={() => setModal({ mode: "edit", balance })}
                      />
                      <DeleteIconButton
                        label={`Delete ${balance.label}`}
                        onClick={() => setModal({ mode: "delete", balance })}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {!readOnly && modal?.mode === "add" && (
        <CashBalanceModal mode="add" onClose={() => setModal(null)} />
      )}
      {!readOnly && modal?.mode === "edit" && (
        <CashBalanceModal
          mode="edit"
          balance={modal.balance}
          onClose={() => setModal(null)}
        />
      )}
      {!readOnly && modal?.mode === "delete" && (
        <CashDeleteConfirmModal
          balance={modal.balance}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}
