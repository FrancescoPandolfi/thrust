"use client";

import Link from "next/link";
import { useI18n } from "@/components/I18nProvider";
import type { ComputedPosition } from "@/lib/calculations";
import {
  formatEur,
  formatNumber,
  formatPct,
  formatPercentPoints,
  formatUsd,
  SHARES_DECIMALS,
} from "@/lib/format";
import { instrumentDetailPath, positionToInstrument } from "@/lib/instruments";
import { CopyValueButton } from "./CopyValueButton";
import { DeleteIconButton, EditIconButton } from "./icons/ActionButtons";

type Props = {
  position: ComputedPosition;
  onEdit: (position: ComputedPosition) => void;
  onDelete: (position: ComputedPosition) => void;
  readOnly?: boolean;
};

export function PositionRow({
  position,
  onEdit,
  onDelete,
  readOnly = false,
}: Props) {
  const { t } = useI18n();
  const plPositive = position.plEur >= 0;
  const plColor = plPositive ? "text-emerald-400" : "text-rose-400";
  const plSign = plPositive ? "+" : "";
  const instrumentLabel = position.isin ?? position.symbol ?? "—";
  const showSecondarySymbol =
    Boolean(position.isin && position.symbol && position.category !== "crypto");
  const detailPath = instrumentDetailPath(positionToInstrument(position));

  return (
    <tr className="border-b border-zinc-800/60 transition-colors even:bg-zinc-900/50 hover:bg-zinc-800/25">
      <td className="px-4 py-3">
        <div className="min-w-0">
          {detailPath ? (
            <Link
              href={detailPath}
              className="font-medium text-zinc-100 underline decoration-zinc-700 underline-offset-2 transition-colors hover:text-accent hover:decoration-accent/60"
            >
              {position.title}
            </Link>
          ) : (
            <span className="font-medium text-zinc-100">{position.title}</span>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] text-zinc-500">
            <span>{instrumentLabel}</span>
            {showSecondarySymbol && <span>· {position.symbol}</span>}
            {position.stale && (
              <span className="rounded bg-amber-900/50 px-1 font-sans text-[10px] text-amber-400">
                {t.portfolio.stale}
              </span>
            )}
          </div>
        </div>
      </td>

      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap text-zinc-400">
        {formatPercentPoints(position.weightPct, 1)}
      </td>

      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
        <div className="text-zinc-200">
          {position.priceEur > 0 && position.priceUsd > 0 ? (
            <span
              className="cursor-help border-b border-dotted border-zinc-600"
              title={formatUsd(position.priceUsd)}
            >
              {formatEur(position.priceEur)}
            </span>
          ) : (
            formatEur(position.priceEur)
          )}
        </div>
        <div className="mt-0.5 inline-flex items-center justify-end gap-1 text-xs text-zinc-500">
          <span>
            {formatNumber(Number.parseFloat(position.shares), 2)}{" "}
            {t.portfolio.sharesShort}
          </span>
          <CopyValueButton
            value={position.shares}
            decimals={SHARES_DECIMALS}
            label={t.portfolio.copyShares}
          />
        </div>
      </td>

      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-zinc-300">
        <span className="inline-flex items-center justify-end gap-1">
          <span>{formatEur(Number.parseFloat(position.loadValueEur))}</span>
          <CopyValueButton
            value={position.loadValueEur}
            decimals={2}
            label={t.portfolio.copyLoadValue}
          />
        </span>
      </td>

      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums whitespace-nowrap text-zinc-100">
        {formatEur(position.valueEur)}
      </td>

      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
        <div className={`font-medium ${plColor}`}>
          {plSign}
          {formatEur(position.plEur)}
        </div>
        <div className={`mt-0.5 text-xs ${plColor} opacity-80`}>
          {plSign}
          {formatPct(position.plPct)}
        </div>
      </td>

      {!readOnly && (
        <td className="px-4 py-3 text-right whitespace-nowrap">
          <div className="flex justify-end gap-1.5">
            <EditIconButton
              label={t.portfolio.editItem(position.title)}
              onClick={() => onEdit(position)}
            />
            <DeleteIconButton
              label={t.portfolio.removeItem(position.title)}
              onClick={() => onDelete(position)}
            />
          </div>
        </td>
      )}
    </tr>
  );
}
