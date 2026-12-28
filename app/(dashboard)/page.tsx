import { PortfolioOverview } from "@/components/PortfolioOverview";
import { PortfolioTable } from "@/components/PortfolioTable";
import { getPortfolioContext, listAccessiblePortfolios } from "@/lib/auth";
import { getMessages } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import { loadPortfolioData } from "@/lib/portfolio";
import { getTodaySummary } from "@/lib/returns";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [locale, context, portfolios, { positions, totals, allocation }, today] =
    await Promise.all([
      getServerLocale(),
      getPortfolioContext(),
      listAccessiblePortfolios(),
      loadPortfolioData(true),
      getTodaySummary(),
    ]);
  const t = getMessages(locale);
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
            {isAggregate
              ? t.portfolio.combinedPortfolio
              : (context?.name ?? t.nav.portfolio)}
          </h1>
          {isAggregate && (
            <p className="mt-1 text-sm text-zinc-400">
              {combinedNames.length > 0
                ? `${combinedNames.join(" + ")} · ${t.portfolio.duplicateMerged}`
                : t.portfolio.aggregatedFallback}
            </p>
          )}
        </div>

        {needsRefresh && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {canRefreshPrices ? (
              <>
                {t.portfolio.staleBannerAdminPrefix}
                <strong>{t.portfolio.staleBannerAdminAction}</strong>
                {t.portfolio.staleBannerAdminSuffix}
              </>
            ) : (
              <>{t.portfolio.staleBannerViewer}</>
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
