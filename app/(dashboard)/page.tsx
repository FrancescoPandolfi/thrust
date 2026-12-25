import { PortfolioOverview } from "@/components/PortfolioOverview";
import { PortfolioTable } from "@/components/PortfolioTable";
import { getPortfolioContext, listAccessiblePortfolios } from "@/lib/auth";
import { loadPortfolioData } from "@/lib/portfolio";
import { getTodaySummary } from "@/lib/returns";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [context, portfolios, { positions, totals, allocation }, today] =
    await Promise.all([
      getPortfolioContext(),
      listAccessiblePortfolios(),
      loadPortfolioData(true),
      getTodaySummary(),
    ]);
  const readOnly = context?.readOnly ?? true;
  const canRefreshPrices = context?.canRefreshPrices ?? false;
  const isAggregate = context?.viewMode === "aggregate";
  const combinedNames = isAggregate
    ? portfolios
        .filter((portfolio) =>
          context.aggregatePortfolioIds.includes(portfolio.id),
        )
        .map((portfolio) => portfolio.name)
    : [];
  const needsRefresh = positions.some(
    (position) => position.stale || position.price <= 0,
  );

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-100">
            {isAggregate ? "Combined portfolio" : (context?.name ?? "Portfolio")}
          </h1>
          {isAggregate && (
            <p className="mt-1 text-sm text-zinc-400">
              {combinedNames.length > 0
                ? `${combinedNames.join(" + ")} · Duplicate holdings merged`
                : "Aggregated view — duplicate holdings are merged."}
            </p>
          )}
        </div>

        {needsRefresh && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {canRefreshPrices ? (
              <>
                Prices are missing or outdated. They refresh automatically every
                few minutes while this tab is open — or use{" "}
                <strong>Refresh prices</strong> once. If the provider
                rate-limits you, auto-refresh backs off for ~20 minutes.
              </>
            ) : (
              <>Prices are missing or outdated. Contact a portfolio admin to refresh market data.</>
            )}
          </div>
        )}

        <PortfolioOverview
          totalValueEur={totals.positionsValueEur}
          totalLoadEur={totals.totalLoadEur}
          totalPlEur={totals.totalPlEur}
          totalPlPct={totals.totalPlPct}
          todayReturnEur={today.returnEur}
          todayReturnPct={today.returnPct}
          allocation={allocation}
          positions={positions}
        />

        <PortfolioTable positions={positions} totals={totals} readOnly={readOnly} />
      </div>
    </>
  );
}
