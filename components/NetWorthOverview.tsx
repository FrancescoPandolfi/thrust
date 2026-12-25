"use client";

import { useState } from "react";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import { NET_WORTH_COLORS } from "@/components/charts/chartTheme";
import { EyeIcon, EyeOffIcon } from "@/components/icons/ActionIcons";
import { formatEur, formatPct, formatPercentPoints } from "@/lib/format";
import type {
  NetWorthGrowthRow,
  NetWorthIncludes,
} from "@/lib/net-worth-calc";

type AllocationSlice = { name: string; value: number };
type MixMode = "macro" | "detail";

const DETAIL_PORTFOLIO_COLORS = ["#DFFF00", "#fbbf24", "#38bdf8", "#fb7185"];

const MIX_MODES: { id: MixMode; label: string }[] = [
  { id: "macro", label: "Macro" },
  { id: "detail", label: "Detail" },
];

type Props = {
  positionsValueEur: number;
  cashValueEur: number;
  realEstateValueEur: number;
  totalPlEur: number;
  totalPlPct: number;
  cashCount: number;
  realEstateCount: number;
  portfolioAllocation: AllocationSlice[];
  includes: NetWorthIncludes;
  onIncludesChange: (next: NetWorthIncludes) => void;
  currentMonthGrowth: NetWorthGrowthRow | null;
  currentYearGrowth: NetWorthGrowthRow | null;
};

function PillarCard({
  label,
  color,
  valueEur,
  sharePct,
  subtitle,
  subtitleClassName,
  included,
  toggleable = false,
  onIncludedChange,
}: {
  label: string;
  color: string;
  valueEur: number;
  sharePct: number | null;
  subtitle: string;
  subtitleClassName?: string;
  included: boolean;
  toggleable?: boolean;
  onIncludedChange?: (included: boolean) => void;
}) {
  const excluded = toggleable && !included;

  return (
    <div
      className={`rounded-lg border p-3.5 transition-[opacity,border-color,background-color] ${
        excluded
          ? "border-zinc-800/60 bg-zinc-950/30"
          : "border-zinc-800/90 bg-zinc-950/60"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2 w-2 shrink-0 rounded-full transition-opacity ${
              excluded ? "opacity-35" : "opacity-100"
            }`}
            style={{ backgroundColor: color }}
          />
          <p
            className={`truncate text-xs font-medium uppercase tracking-wide ${
              excluded ? "text-zinc-500" : "text-zinc-400"
            }`}
          >
            {label}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {excluded ? (
            <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
              Hidden
            </span>
          ) : (
            sharePct != null && (
              <span className="font-mono text-xs tabular-nums text-zinc-400">
                {formatPercentPoints(sharePct)}
              </span>
            )
          )}
          {toggleable && onIncludedChange && (
            <button
              type="button"
              onClick={() => onIncludedChange(!included)}
              aria-label={
                included
                  ? `Exclude ${label} from net worth`
                  : `Include ${label} in net worth`
              }
              aria-pressed={included}
              title={included ? "Exclude from total" : "Include in total"}
              className={`cursor-pointer rounded-md p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
                included
                  ? "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                  : "text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300"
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

      <div className="relative mt-1.5 w-fit">
        <p
          className={`font-mono text-lg font-semibold tabular-nums transition-colors ${
            excluded ? "text-zinc-500" : "text-zinc-100"
          }`}
        >
          {formatEur(valueEur)}
        </p>
        {excluded && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-zinc-500"
          />
        )}
      </div>

      <p
        className={`mt-1 truncate text-xs ${
          excluded ? "text-zinc-600" : (subtitleClassName ?? "text-zinc-500")
        }`}
      >
        {subtitle}
      </p>
    </div>
  );
}

function GrowthPill({
  label,
  row,
  prominent = false,
}: {
  label: string;
  row: NetWorthGrowthRow;
  prominent?: boolean;
}) {
  const positive = row.growthEur >= 0;
  const sign = positive ? "+" : "";
  const pct =
    row.growthPct != null ? ` (${sign}${formatPct(row.growthPct)})` : "";

  if (prominent) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs tabular-nums ${
          positive
            ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
            : "border-rose-500/25 bg-rose-500/10 text-rose-400"
        }`}
      >
        <span>
          {sign}
          {formatEur(row.growthEur)}
          {pct}
        </span>
        <span className="font-sans text-[11px] text-zinc-400">{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
      <span>{label}</span>
      <span
        className={`font-mono tabular-nums ${
          positive ? "text-emerald-400/90" : "text-rose-400/90"
        }`}
      >
        {sign}
        {formatEur(row.growthEur)}
        {pct}
      </span>
    </span>
  );
}

export function NetWorthOverview({
  positionsValueEur,
  cashValueEur,
  realEstateValueEur,
  totalPlEur,
  totalPlPct,
  cashCount,
  realEstateCount,
  portfolioAllocation,
  includes,
  onIncludesChange,
  currentMonthGrowth,
  currentYearGrowth,
}: Props) {
  const [mixMode, setMixMode] = useState<MixMode>("macro");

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
    !includes.cash && cashValueEur > 0 ? "cash" : null,
    !includes.realEstate && realEstateValueEur > 0 ? "real estate" : null,
  ].filter(Boolean);

  const plPositive = totalPlEur >= 0;
  const plPrefix = plPositive ? "+" : "";
  const plPctPrefix = totalPlPct >= 0 ? "+" : "";
  const plSubtitle = `P/L ${plPrefix}${formatEur(totalPlEur)} (${plPctPrefix}${formatPct(totalPlPct)})`;

  const showYtd =
    currentYearGrowth != null &&
    currentYearGrowth.startDate !== currentMonthGrowth?.startDate;

  const barSegments = [
    {
      id: "portfolio",
      label: "Portfolio",
      value: positionsValueEur,
      pct: portfolioPct,
      color: NET_WORTH_COLORS.portfolio,
    },
    ...(includes.cash
      ? [
          {
            id: "cash",
            label: "Cash",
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
            label: "Real Estate",
            value: activeRealEstateEur,
            pct: realEstatePct ?? 0,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ].filter((segment) => segment.value > 0);

  const macroSlices = barSegments.map((segment) => ({
    name: segment.label,
    value: segment.value,
    color: segment.color,
  }));

  const detailSlices = [
    ...portfolioAllocation.map((slice, index) => ({
      name: slice.name,
      value: slice.value,
      color: DETAIL_PORTFOLIO_COLORS[index % DETAIL_PORTFOLIO_COLORS.length],
    })),
    ...(includes.cash && activeCashEur > 0
      ? [
          {
            name: "Cash",
            value: activeCashEur,
            color: NET_WORTH_COLORS.cash,
          },
        ]
      : []),
    ...(includes.realEstate && activeRealEstateEur > 0
      ? [
          {
            name: "Real Estate",
            value: activeRealEstateEur,
            color: NET_WORTH_COLORS.realEstate,
          },
        ]
      : []),
  ];

  const liquidValueEur = positionsValueEur + activeCashEur;
  const liquidSharePct = pctOfNetWorth(liquidValueEur);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_310px] lg:items-stretch">
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              Total Net Worth
            </p>
            {excludedLabels.length > 0 && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                Excluding {excludedLabels.join(" and ")}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-zinc-100 sm:text-4xl">
              {formatEur(netWorthEur)}
            </p>
            {currentMonthGrowth && (
              <GrowthPill
                label="this month"
                row={currentMonthGrowth}
                prominent
              />
            )}
            {showYtd && currentYearGrowth && (
              <GrowthPill label="YTD" row={currentYearGrowth} />
            )}
          </div>

          <div
            className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
            role="img"
            aria-label={
              barSegments.length > 0
                ? `Asset mix: ${barSegments
                    .map(
                      (segment) =>
                        `${segment.label} ${formatPercentPoints(segment.pct)}`,
                    )
                    .join(", ")}`
                : "No assets yet"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <PillarCard
            label="Portfolio"
            color={NET_WORTH_COLORS.portfolio}
            valueEur={positionsValueEur}
            sharePct={portfolioPct}
            subtitle={plSubtitle}
            subtitleClassName={
              plPositive ? "text-emerald-400/90" : "text-rose-400/90"
            }
            included
          />
          <PillarCard
            label="Cash"
            color={NET_WORTH_COLORS.cash}
            valueEur={cashValueEur}
            sharePct={cashPct}
            subtitle={
              cashCount === 0
                ? "No accounts yet"
                : `${cashCount} ${cashCount === 1 ? "account" : "accounts"}`
            }
            included={includes.cash}
            toggleable
            onIncludedChange={(cash) =>
              onIncludesChange({ ...includes, cash })
            }
          />
          <PillarCard
            label="Real Estate"
            color={NET_WORTH_COLORS.realEstate}
            valueEur={realEstateValueEur}
            sharePct={realEstatePct}
            subtitle={
              realEstateCount === 0
                ? "No properties yet"
                : `${realEstateCount} ${
                    realEstateCount === 1 ? "property" : "properties"
                  }`
            }
            included={includes.realEstate}
            toggleable
            onIncludedChange={(realEstate) =>
              onIncludesChange({ ...includes, realEstate })
            }
          />
        </div>
      </section>

      <aside className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            Asset mix
          </h2>
          <div className="flex shrink-0 gap-0.5 rounded-md border border-zinc-800 bg-zinc-950 p-0.5">
            {MIX_MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={mixMode === item.id}
                onClick={() => setMixMode(item.id)}
                className={`cursor-pointer rounded px-2 py-1 text-[10px] font-medium uppercase tracking-wide transition-colors ${
                  mixMode === item.id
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
          <AllocationDonut
            data={mixMode === "macro" ? macroSlices : detailSlices}
            compact
            embedded
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5 text-xs">
          <span className="text-zinc-500">
            {includes.cash ? "Liquid assets" : "Invested assets"}
          </span>
          <span className="font-mono tabular-nums text-zinc-300">
            {formatEur(liquidValueEur)}
            {netWorthEur > 0 && (
              <span className="ml-1.5 text-zinc-500">
                ({formatPercentPoints(liquidSharePct, 0)})
              </span>
            )}
          </span>
        </div>
      </aside>
    </div>
  );
}
