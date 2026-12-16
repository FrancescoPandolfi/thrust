import { and, eq, inArray, or } from "drizzle-orm";
import { getPortfolioContext } from "./auth";
import { getDb } from "./db";
import {
  cacheIsin,
  cacheQuoteSymbol,
  hasInstrumentId,
  normalizeInstrument,
  positionToInstrument,
  quoteKey,
  type InstrumentRef,
} from "./instruments";
import {
  getQuoteMap,
  hasMissingQuotes,
  refreshPortfolioQuotes,
  type Quote,
} from "./prices";
import { positions, priceCache } from "./schema";

export type RefreshQuotesResult = {
  quotes: Map<string, Quote>;
  refreshed: number;
  skipped: number;
};

export type SoftRefreshQuotesResult = RefreshQuotesResult & {
  /** True only when at least one instrument was fetched from a provider. */
  didFetch: boolean;
};

async function resolvePortfolioIds(): Promise<string[]> {
  const context = await getPortfolioContext();
  if (!context) {
    throw new Error("No portfolio access");
  }
  if (context.viewMode === "aggregate") {
    return context.aggregatePortfolioIds;
  }
  return [context.id];
}

async function loadPortfolioInstruments() {
  const portfolioIds = await resolvePortfolioIds();
  const db = getDb();
  const rows = await db
    .select()
    .from(positions)
    .where(inArray(positions.portfolioId, portfolioIds));
  return rows.map(positionToInstrument);
}

function countFreshQuotes(
  quotes: Map<string, Quote>,
  instrumentCount: number,
): RefreshQuotesResult {
  let refreshed = 0;
  for (const quote of quotes.values()) {
    if (quote.price > 0 && !quote.stale) refreshed++;
  }
  return {
    quotes,
    refreshed,
    skipped: instrumentCount - refreshed,
  };
}

/** Manual refresh: may bypass in-process cooldown. Still only re-fetches stale rows unless forced elsewhere. */
export async function refreshAllPositionQuotes(): Promise<RefreshQuotesResult> {
  const instruments = await loadPortfolioInstruments();
  const quotes = await getQuoteMap(instruments, {
    refresh: true,
    bypassCooldown: true,
  });
  return countFreshQuotes(quotes, instruments.length);
}

/**
 * Auto / background refresh: never bypasses cooldown, never forces fresh
 * instruments that are still within TTL. Safe against Yahoo rate limits.
 */
export async function refreshStalePositionQuotes(): Promise<SoftRefreshQuotesResult> {
  const instruments = await loadPortfolioInstruments();
  const before = await getQuoteMap(instruments, { refresh: false });
  const neededRefresh =
    instruments.length === 0
      ? false
      : [...before.values()].some(
          (quote) => quote.price <= 0 || Boolean(quote.stale),
        ) || before.size < instruments.filter(hasInstrumentId).length;

  if (!neededRefresh) {
    return {
      ...countFreshQuotes(before, instruments.length),
      didFetch: false,
    };
  }

  try {
    const { updated } = await refreshPortfolioQuotes(instruments, {
      force: false,
      bypassCooldown: false,
    });
    const quotes = await getQuoteMap(instruments, { refresh: false });
    return {
      ...countFreshQuotes(quotes, instruments.length),
      didFetch: updated.length > 0,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/please wait|rate limit|429/i.test(message)) {
      const quotes = await getQuoteMap(instruments, { refresh: false });
      return {
        ...countFreshQuotes(quotes, instruments.length),
        didFetch: false,
      };
    }
    throw error;
  }
}

export function quotesRefreshFailed(quotes: Map<string, Quote>): boolean {
  return hasMissingQuotes([...quotes.values()]);
}

function uniquePositionInstruments(
  instruments: InstrumentRef[],
): InstrumentRef[] {
  const seen = new Set<string>();
  const unique: InstrumentRef[] = [];
  for (const instrument of instruments) {
    const normalized = normalizeInstrument(instrument);
    const key = quoteKey(normalized);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(normalized);
  }
  return unique;
}

/** Latest market-data fetch time across current portfolio positions. */
export async function getLastQuoteRefreshAt(): Promise<Date | null> {
  const portfolioIds = await resolvePortfolioIds();
  const db = getDb();
  const posRows = await db
    .select()
    .from(positions)
    .where(inArray(positions.portfolioId, portfolioIds));
  const instruments = uniquePositionInstruments(
    posRows.map(positionToInstrument).filter(hasInstrumentId),
  );
  if (instruments.length === 0) return null;

  const rows = await db
    .select({ fetchedAt: priceCache.fetchedAt })
    .from(priceCache)
    .where(
      or(
        ...instruments.map((instrument) =>
          and(
            eq(priceCache.isin, cacheIsin(instrument)),
            eq(priceCache.quoteSymbol, cacheQuoteSymbol(instrument)),
          ),
        ),
      ),
    );

  if (rows.length === 0) return null;

  return rows.reduce(
    (latest, row) => (row.fetchedAt > latest ? row.fetchedAt : latest),
    rows[0].fetchedAt,
  );
}
