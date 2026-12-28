"use client";

import { useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { NET_WORTH_COLORS } from "@/components/charts/chartTheme";
import { formatEur, formatPercentPoints } from "@/lib/format";
import type { RealEstateAsset } from "@/lib/schema";
import { RealEstateDeleteConfirmModal } from "./RealEstateDeleteConfirmModal";
import { RealEstateModal } from "./RealEstateModal";
import { DeleteIconButton, EditIconButton } from "./icons/ActionButtons";
import { PlusIcon } from "./icons/ActionIcons";

type Props = {
  assets: RealEstateAsset[];
  realEstateValueEur: number;
  netWorthEur: number;
  excluded?: boolean;
  readOnly?: boolean;
};

type ModalState =
  | { mode: "add" }
  | { mode: "edit"; asset: RealEstateAsset }
  | { mode: "delete"; asset: RealEstateAsset }
  | null;

export function RealEstateSection({
  assets,
  realEstateValueEur,
  netWorthEur,
  excluded = false,
  readOnly = false,
}: Props) {
  const { t } = useI18n();
  const [modal, setModal] = useState<ModalState>(null);

  const sortedAssets = [...assets].sort(
    (a, b) => Number.parseFloat(b.valueEur) - Number.parseFloat(a.valueEur),
  );
  const shareOfNetWorth =
    !excluded && netWorthEur > 0
      ? (realEstateValueEur / netWorthEur) * 100
      : null;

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
                style={{ backgroundColor: NET_WORTH_COLORS.realEstate }}
              />
              <h2 className="text-sm font-medium text-zinc-200">
                {t.realEstate.sectionTitle}
              </h2>
            </div>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-zinc-400">
              {formatEur(realEstateValueEur)}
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
              {t.realEstate.addProperty}
            </button>
          )}
        </div>

        {sortedAssets.length === 0 ? (
          <p className="px-4 py-6 text-sm text-zinc-500">
            {t.realEstate.empty}
          </p>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {sortedAssets.map((asset) => {
              const value = Number.parseFloat(asset.valueEur);
              const pct =
                !excluded && netWorthEur > 0
                  ? (value / netWorthEur) * 100
                  : null;

              return (
                <div
                  key={asset.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-zinc-800/25"
                >
                  <p className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                    {asset.label}
                  </p>

                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="text-sm text-zinc-100">
                      {formatEur(value)}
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
                        label={t.portfolio.editItem(asset.label)}
                        onClick={() => setModal({ mode: "edit", asset })}
                      />
                      <DeleteIconButton
                        label={t.portfolio.deleteItem(asset.label)}
                        onClick={() => setModal({ mode: "delete", asset })}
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
        <RealEstateModal mode="add" onClose={() => setModal(null)} />
      )}
      {!readOnly && modal?.mode === "edit" && (
        <RealEstateModal
          mode="edit"
          asset={modal.asset}
          onClose={() => setModal(null)}
        />
      )}
      {!readOnly && modal?.mode === "delete" && (
        <RealEstateDeleteConfirmModal
          asset={modal.asset}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}
