"use client";

import { useI18n } from "@/components/I18nProvider";
import { NET_WORTH_COLORS } from "@/components/charts/chartTheme";
import { EyeIcon, EyeOffIcon } from "@/components/icons/ActionIcons";
import { formatEur, formatPct, formatPercentPoints } from "@/lib/format";
import type {
  NetWorthGrowthRow,
  NetWorthIncludes,
} from "@/lib/net-worth-calc";

type Props = {
  positionsValueEur: number;
  cashValueEur: number;
  realEstateValueEur: number;
  includes: NetWorthIncludes;
  onIncludesChange: (next: NetWorthIncludes) => void;
  currentMonthGrowth: NetWorthGrowthRow | null;
};

function PillarItem({
  label,
  color,
  valueEur,
  sharePct,
  included,
  toggleable = false,
  onIncludedChange,
}: {
  label: string;
  color: string;
  valueEur: number;
  sharePct: number | null;
  included: boolean;
  toggleable?: boolean;
  onIncludedChange?: (included: boolean) => void;
}) {
  const { t } = useI18n();
  const excluded = toggleable && !included;

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full transition-opacity ${
              excluded ? "opacity-30" : "opacity-100"
            }`}
            style={{ backgroundColor: color }}
          />
          <p
            className={`truncate text-xs uppercase tracking-wide ${
              excluded ? "text-zinc-600" : "text-zinc-500"
            }`}
          >
            {label}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!excluded && sharePct != null && (
            <span className="font-mono text-xs tabular-nums text-zinc-500">
              {formatPercentPoints(sharePct, 0)}
            </span>
          )}
          {toggleable && onIncludedChange && (
            <button
              type="button"
              onClick={() => onIncludedChange(!included)}
              aria-label={
                included
                  ? t.netWorth.excludeLabel(label)
                  : t.netWorth.includeLabel(label)
              }
              aria-pressed={included}
              title={
                included
                  ? t.netWorth.excludeFromTotal
                  : t.netWorth.includeInTotal
              }
              className={`cursor-pointer rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                included
                  ? "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                  : "text-zinc-600 hover:bg-zinc-800 hover:text-zinc-300"
              }`}
            >
              {included ? (
                <EyeIcon className="h-3.5 w-3.5" />
              ) : (
                <EyeOffIcon className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      <div className="relative mt-1 w-fit">
        <p
          className={`font-mono text-lg font-semibold tabular-nums transition-colors ${
            excluded ? "text-zinc-600" : "text-zinc-100"
          }`}
        >
          {formatEur(valueEur)}
        </p>
        {excluded && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-zinc-600"
          />
        )}
      </div>
    </div>
  );
}

export function NetWorthOverview({
  positionsValueEur,
  cashValueEur,
  realEstateValueEur,
  includes,
  onIncludesChange,
  currentMonthGrowth,
}: Props) {
  const { t } = useI18n();
  const activeCashEur = includes.cash ? cashValueEur : 0;
  const activeRealEstateEur = includes.realEstate ? realEstateValueEur : 0;
  const netWorthEur = positionsValueEur + activeCashEur + activeRealEstateEur;

  const pctOfNetWorth = (value: number) =>
    netWorthEur > 0 ? (value / netWorthEur) * 100 : 0;

  const portfolioPct = pctOfNetWorth(positionsValueEur);
  const cashPct = includes.cash ? pctOfNetWorth(activeCashEur) : null;
  const realEstatePct = includes.realEstate
    ? pctOfNetWorth(activeRealEstateEur)
    : null;

  const excludedLabels = [
    !includes.cash && cashValueEur > 0 ? t.netWorth.liquidityLower : null,
    !includes.realEstate && realEstateValueEur > 0
      ? t.netWorth.realEstateLower
      : null,
  ].filter(Boolean);

  const barSegments = [
    {
      id: "portfolio",
      label: t.netWorth.portfolio,
      value: positionsValueEur,
      pct: portfolioPct,
      color: NET_WORTH_COLORS.portfolio,
    },
    ...(includes.cash
      ? [
          {
            id: "cash",
            label: t.netWorth.liquidity,
            value: activeCashEur,
            pct: cashPct ?? 0,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate
      ? [
          {
            id: "realEstate",
            label: t.netWorth.realEstate,
            value: activeRealEstateEur,
            pct: realEstatePct ?? 0,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ].filter((segment) => segment.value > 0);

  const monthPositive = (currentMonthGrowth?.growthEur ?? 0) >= 0;
  const monthSign = monthPositive ? "+" : "";

  return (
    <section className="flex flex-col justify-between gap-6 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            {t.netWorth.totalNetWorth}
          </p>
          {excludedLabels.length > 0 && (
            <span className="text-xs text-amber-400">
              {t.netWorth.excluding(excludedLabels.join(t.netWorth.and))}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-zinc-100 sm:text-4xl">
            {formatEur(netWorthEur)}
          </p>
          {currentMonthGrowth && (
            <p className="text-sm">
              <span
                className={`font-mono tabular-nums ${
                  monthPositive ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {monthSign}
                {formatEur(currentMonthGrowth.growthEur)}
                {currentMonthGrowth.growthPct != null
                  ? ` (${monthSign}${formatPct(currentMonthGrowth.growthPct)})`
                  : ""}
              </span>
              <span className="ml-1.5 text-xs text-zinc-500">
                {t.netWorth.thisMonth}
              </span>
            </p>
          )}
        </div>

        <div
          className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-zinc-800"
          role="img"
          aria-label={
            barSegments.length > 0
              ? `${barSegments
                  .map(
                    (segment) =>
                      `${segment.label} ${formatPercentPoints(segment.pct)}`,
                  )
                  .join(", ")}`
              : t.netWorth.noAssetsYet
          }
        >
          {barSegments.map((segment, index) => (
            <div
              key={segment.id}
              title={`${segment.label}: ${formatEur(segment.value)} (${formatPercentPoints(segment.pct)})`}
              className={`h-full transition-[width] duration-300 ${
                index > 0 ? "border-l-2 border-zinc-900" : ""
              }`}
              style={{
                width: `${segment.pct}%`,
                backgroundColor: segment.color,
              }}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 border-t border-zinc-800 pt-4 sm:grid-cols-3">
        <PillarItem
          label={t.netWorth.portfolio}
          color={NET_WORTH_COLORS.portfolio}
          valueEur={positionsValueEur}
          sharePct={portfolioPct}
          included
        />
        <PillarItem
          label={t.netWorth.liquidity}
          color={NET_WORTH_COLORS.cash}
          valueEur={cashValueEur}
          sharePct={cashPct}
          included={includes.cash}
          toggleable
          onIncludedChange={(cash) => onIncludesChange({ ...includes, cash })}
        />
        <PillarItem
          label={t.netWorth.realEstate}
          color={NET_WORTH_COLORS.realEstate}
          valueEur={realEstateValueEur}
          sharePct={realEstatePct}
          included={includes.realEstate}
          toggleable
          onIncludedChange={(realEstate) =>
            onIncludesChange({ ...includes, realEstate })
          }
        />
      </div>
    </section>
  );
}
