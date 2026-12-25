"use client";

import { useState } from "react";
import { NET_WORTH_COLORS } from "@/components/charts/chartTheme";
import { formatEur, formatPercentPoints } from "@/lib/format";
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
          excluded ? "border-zinc-800/60 opacity-65" : "border-zinc-800"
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
            </div>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-zinc-400">
              {formatEur(cashValueEur)}
              {shareOfNetWorth != null && (
                <span className="ml-1.5 text-zinc-500">
                  · {formatPercentPoints(shareOfNetWorth, 0)}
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
          <p className="px-4 py-6 text-sm text-zinc-500">No cash balances yet.</p>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {sortedBalances.map((balance) => {
              const amount = Number.parseFloat(balance.amountEur);
              const pct =
                !excluded && netWorthEur > 0
                  ? (amount / netWorthEur) * 100
                  : null;

              return (
                <div
                  key={balance.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-zinc-800/25"
                >
                  <p className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                    {balance.label}
                  </p>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="text-sm text-zinc-100">
                      {formatEur(amount)}
                    </span>
                    {pct != null && (
                      <span className="ml-2 text-xs text-zinc-500">
                        {formatPercentPoints(pct, 1)}
                      </span>
                    )}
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
