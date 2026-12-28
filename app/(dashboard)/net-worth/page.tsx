import { NetWorthPageClient } from "@/components/NetWorthPageClient";
import { getCurrentUserRole } from "@/lib/auth";
import { getRomeDate } from "@/lib/dates";
import { getNetWorthPoints } from "@/lib/net-worth-growth";
import { loadPortfolioData } from "@/lib/portfolio";
import {
  getDailyReturns,
  getGrowthReport,
  getTodaySummary,
} from "@/lib/returns";
import { loadCurrentUserAssets } from "@/lib/user-assets";

export const dynamic = "force-dynamic";

export default async function NetWorthPage() {
  const todayPromise = getTodaySummary();
  const [
    role,
    { cash, realEstate },
    { totals, allocation, portfolioIds },
    today,
    daily,
    investmentGrowth,
  ] = await Promise.all([
    getCurrentUserRole(),
    loadCurrentUserAssets(),
    loadPortfolioData(),
    todayPromise,
    getDailyReturns("1970-01-01"),
    todayPromise.then((summary) => getGrowthReport(summary.endValueEur)),
  ]);

  const readOnly = role === "viewer";
  const points = await getNetWorthPoints(portfolioIds);
  const todayDate = getRomeDate();

  return (
    <NetWorthPageClient
      positionsValueEur={totals.positionsValueEur}
      cashValueEur={totals.cashValueEur}
      realEstateValueEur={totals.realEstateValueEur}
      portfolioAllocation={allocation}
      cash={cash}
      realEstate={realEstate}
      points={points}
      todayDate={todayDate}
      today={{
        date: today.date,
        startValueEur: today.startValueEur,
        endValueEur: today.endValueEur,
        returnEur: today.returnEur,
        returnPct: today.returnPct,
        inProgress: today.inProgress,
      }}
      daily={daily}
      investmentGrowth={investmentGrowth}
      readOnly={readOnly}
    />
  );
}
