import { NetWorthPageClient } from "@/components/NetWorthPageClient";
import { getCurrentUserRole } from "@/lib/auth";
import { getRomeDate } from "@/lib/dates";
import { getNetWorthPoints } from "@/lib/net-worth-growth";
import { loadPortfolioData } from "@/lib/portfolio";
import { loadCurrentUserAssets } from "@/lib/user-assets";

export const dynamic = "force-dynamic";

export default async function NetWorthPage() {
  const [role, { cash, realEstate }, { totals, allocation, portfolioIds }] =
    await Promise.all([
      getCurrentUserRole(),
      loadCurrentUserAssets(),
      loadPortfolioData(),
    ]);
  const readOnly = role === "viewer";
  const points = await getNetWorthPoints(portfolioIds);
  const todayDate = getRomeDate();

  return (
    <NetWorthPageClient
      positionsValueEur={totals.positionsValueEur}
      cashValueEur={totals.cashValueEur}
      realEstateValueEur={totals.realEstateValueEur}
      totalPlEur={totals.totalPlEur}
      totalPlPct={totals.totalPlPct}
      portfolioAllocation={allocation}
      cash={cash}
      realEstate={realEstate}
      points={points}
      todayDate={todayDate}
      readOnly={readOnly}
    />
  );
}
