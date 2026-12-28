import Link from "next/link";
import { redirect } from "next/navigation";
import { inArray } from "drizzle-orm";
import { CapitalFlowsTable } from "@/components/CapitalFlowsTable";
import { PortfolioDeleteSection } from "@/components/PortfolioDeleteSection";
import { PortfolioMemberManagement } from "@/components/PortfolioMemberManagement";
import { PortfolioRenameForm } from "@/components/PortfolioRenameForm";
import { PortfolioReturnsResetSection } from "@/components/PortfolioReturnsResetSection";
import { TickerDiagnostics } from "@/components/TickerDiagnostics";
import { UserManagement } from "@/components/UserManagement";
import { CapitalFlowsMonthlyChart } from "@/components/charts/CapitalFlowsMonthlyChart";
import { listUsersAction } from "@/lib/actions/users";
import {
  getCurrentUserRole,
  getPortfolioContext,
  listAccessiblePortfolios,
} from "@/lib/auth";
import { getCapitalFlows, getCapitalFlowsByMonth } from "@/lib/capital-flows";
import { getDb } from "@/lib/db";
import { formatEur } from "@/lib/format";
import { getMessages, type Locale } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n-server";
import {
  formatInstrumentLabel,
  positionToInstrument,
  quoteKey,
} from "@/lib/instruments";
import { loadMarketContext } from "@/lib/market-data";
import { mergePositionsByInstrument } from "@/lib/portfolio";
import { listPortfolioMembers } from "@/lib/portfolios";
import { getQuoteProvider, getQuotes, type Quote } from "@/lib/prices";
import { positions } from "@/lib/schema";

export const dynamic = "force-dynamic";

type SettingsTab = "portfolio" | "flows" | "quotes" | "users";

function resolveTab(
  raw: string | undefined,
  isAdmin: boolean,
): SettingsTab {
  if (raw === "flows") return "flows";
  if (raw === "quotes") return "quotes";
  if (raw === "users" && isAdmin) return "users";
  return "portfolio";
}

function toSnapshot(quote: Quote) {
  return {
    isin: quote.isin,
    symbol: quote.symbol,
    label: formatInstrumentLabel(quote),
    price: quote.price,
    currency: quote.currency,
    priceEur: quote.priceEur,
    fetchedAt: quote.fetchedAt.toISOString(),
    stale: quote.stale ?? false,
  };
}

type Props = {
  searchParams: Promise<{ tab?: string }>;
};

export default async function SettingsPage({ searchParams }: Props) {
  const [locale, params, context, role] = await Promise.all([
    getServerLocale(),
    searchParams,
    getPortfolioContext(),
    getCurrentUserRole(),
  ]);

  if (!context || !role) {
    redirect("/login");
  }

  const t = getMessages(locale);
  const isAdmin = role === "admin";
  const activeTab = resolveTab(params.tab, isAdmin);

  const tabs: { id: SettingsTab; label: string; href: string }[] = [
    { id: "portfolio", label: t.settings.tabPortfolio, href: "/settings" },
    { id: "flows", label: t.settings.tabFlows, href: "/settings?tab=flows" },
    { id: "quotes", label: t.settings.tabQuotes, href: "/settings?tab=quotes" },
    ...(isAdmin
      ? [
          {
            id: "users" as const,
            label: t.settings.tabUsers,
            href: "/settings?tab=users",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-2xl font-semibold text-zinc-100">
            {t.settings.title}
          </h1>
          <nav
            aria-label={t.settings.navAria}
            className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1"
          >
            {tabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                    active
                      ? "bg-zinc-800 text-accent"
                      : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {activeTab === "portfolio" && (
        <PortfolioTab context={context} locale={locale} />
      )}
      {activeTab === "flows" && <FlowsTab locale={locale} />}
      {activeTab === "quotes" && (
        <QuotesTab context={context} role={role} locale={locale} />
      )}
      {activeTab === "users" && isAdmin && <UsersTab />}
    </div>
  );
}

async function PortfolioTab({
  context,
  locale,
}: {
  context: NonNullable<Awaited<ReturnType<typeof getPortfolioContext>>>;
  locale: Locale;
}) {
  const t = getMessages(locale);
  if (context.viewMode === "aggregate") {
    const portfolios = await listAccessiblePortfolios();
    return (
      <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="text-sm font-medium text-zinc-200">
          {t.settings.combinedReadOnlyTitle}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          {t.settings.combinedReadOnlyBody}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {portfolios.map((portfolio) => (
            <li
              key={portfolio.id}
              className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300"
            >
              {portfolio.name}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const [members, accessiblePortfolios] = await Promise.all([
    listPortfolioMembers(context.id),
    listAccessiblePortfolios(),
  ]);

  return (
    <div className="space-y-6">
      <PortfolioRenameForm
        initialName={context.name}
        portfolioRole={context.role}
      />
      <PortfolioMemberManagement
        portfolioName={context.name}
        portfolioRole={context.role}
        members={members}
      />
      <PortfolioReturnsResetSection
        portfolioName={context.name}
        portfolioRole={context.role}
        showResetAll={accessiblePortfolios.length > 1}
      />
      <PortfolioDeleteSection
        portfolioName={context.name}
        portfolioRole={context.role}
        canDelete={accessiblePortfolios.length > 1}
      />
    </div>
  );
}

async function QuotesTab({
  context,
  role,
  locale,
}: {
  context: NonNullable<Awaited<ReturnType<typeof getPortfolioContext>>>;
  role: string;
  locale: Locale;
}) {
  const t = getMessages(locale);
  const portfolioIds =
    context.viewMode === "aggregate"
      ? context.aggregatePortfolioIds
      : [context.id];

  const [ctx, posRows] = await Promise.all([
    loadMarketContext(),
    portfolioIds.length > 0
      ? getDb()
          .select()
          .from(positions)
          .where(inArray(positions.portfolioId, portfolioIds))
          .orderBy(positions.sortOrder)
      : Promise.resolve([]),
  ]);

  const readOnly = context.readOnly ?? role === "viewer";
  const canRefreshPrices = context.canRefreshPrices ?? !readOnly;
  const mergedRows =
    portfolioIds.length > 1 ? mergePositionsByInstrument(posRows) : posRows;
  const instruments = mergedRows.map(positionToInstrument);
  const quotes = await getQuotes(instruments);
  const quoteByKey = new Map(quotes.map((q) => [quoteKey(q), q]));

  const rows = mergedRows.map((pos) => {
    const instrument = positionToInstrument(pos);
    const quote = quoteByKey.get(quoteKey(instrument));
    const ok = quote != null && quote.price > 0;
    return {
      id: pos.id,
      isin: pos.isin,
      symbol: pos.symbol,
      label: formatInstrumentLabel(instrument),
      title: pos.title,
      provider: getQuoteProvider(instrument, ctx),
      ok,
      error: ok ? undefined : t.quotes.noCachedPrice,
      quote: quote && quote.price > 0 ? toSnapshot(quote) : null,
    };
  });

  return (
    <TickerDiagnostics
      positions={rows}
      readOnly={readOnly}
      canRefreshPrices={canRefreshPrices}
    />
  );
}

async function FlowsTab({ locale }: { locale: Locale }) {
  const t = getMessages(locale);
  const [flows, monthlyFlows] = await Promise.all([
    getCapitalFlows(),
    getCapitalFlowsByMonth(),
  ]);
  let totalIn = 0;
  let totalOut = 0;
  for (const row of flows) {
    if (row.amountEur >= 0) totalIn += row.amountEur;
    else totalOut += Math.abs(row.amountEur);
  }
  const net = totalIn - totalOut;

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-6 rounded-xl border border-zinc-800 bg-zinc-900 p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
            {t.settings.netCapitalFlows}
          </p>
          <p
            className={`mt-1.5 font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${
              net >= 0 ? "text-zinc-100" : "text-rose-400"
            }`}
          >
            {net >= 0 ? "+" : ""}
            {formatEur(net)}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-zinc-800 pt-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              {t.settings.totalIn}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
              +{formatEur(totalIn)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              {t.settings.totalOut}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-rose-400">
              {totalOut > 0 ? `−${formatEur(totalOut)}` : formatEur(0)}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-zinc-500">
              {t.settings.operations}
            </p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {flows.length}
            </p>
          </div>
        </div>
      </section>

      <CapitalFlowsMonthlyChart data={monthlyFlows} />

      <CapitalFlowsTable rows={flows} />
    </div>
  );
}

async function UsersTab() {
  const users = await listUsersAction();
  return <UserManagement initialUsers={users} />;
}
