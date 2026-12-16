import { AppShell } from "@/components/AppShell";
import { RefreshPricesButton } from "@/components/RefreshPricesButton";
import {
  getCurrentUserRole,
  getPortfolioContext,
  listAccessiblePortfolios,
} from "@/lib/auth";
import { getLastQuoteRefreshAt } from "@/lib/refresh-quotes";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [role, portfolioContext, portfolios, lastPriceUpdate] =
    await Promise.all([
      getCurrentUserRole(),
      getPortfolioContext(),
      listAccessiblePortfolios(),
      getLastQuoteRefreshAt().catch(() => null),
    ]);
  if (!role) {
    redirect("/login");
  }

  const readOnly = portfolioContext?.readOnly ?? true;
  const canRefreshPrices = portfolioContext?.canRefreshPrices ?? false;

  return (
    <AppShell
      role={role}
      readOnly={readOnly}
      portfolios={portfolios}
      portfolioContext={portfolioContext}
    >
      {children}
      {canRefreshPrices && (
        <RefreshPricesButton
          lastPriceUpdate={lastPriceUpdate?.toISOString() ?? null}
        />
      )}
    </AppShell>
  );
}
