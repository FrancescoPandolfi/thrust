import { NextResponse } from "next/server";
import {
  getPortfolioContext,
  isAuthenticated,
} from "@/lib/auth";
import { productionErrorMessage } from "@/lib/env";
import { logProductionError } from "@/lib/errors";
import { allQuotesStale, getQuotes } from "@/lib/prices";
import {
  quotesRefreshFailed,
  refreshAllPositionQuotes,
  refreshStalePositionQuotes,
} from "@/lib/refresh-quotes";
import { getDb } from "@/lib/db";
import { positionToInstrument } from "@/lib/instruments";
import { positions } from "@/lib/schema";
import { inArray } from "drizzle-orm";

export const dynamic = "force-dynamic";

async function fetchQuotes(options: { refresh: boolean; force: boolean }) {
  const context = await getPortfolioContext();
  if (!context) {
    return getQuotes([], options);
  }

  const portfolioIds =
    context.viewMode === "aggregate"
      ? context.aggregatePortfolioIds
      : [context.id];

  const db = getDb();
  const rows = await db
    .select()
    .from(positions)
    .where(inArray(positions.portfolioId, portfolioIds));
  const instruments = rows.map(positionToInstrument);
  return getQuotes(instruments, options);
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const quotes = await fetchQuotes({ refresh: false, force: false });
    return NextResponse.json({ quotes });
  } catch (error) {
    console.error(error);
    await logProductionError("api/quotes", error);
    return NextResponse.json(
      {
        error: productionErrorMessage(error, "Failed to fetch quotes"),
        rateLimited: true,
      },
      { status: 429 },
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const context = await getPortfolioContext();
  if (!context || !context.canRefreshPrices) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let mode: "manual" | "auto" = "manual";
  try {
    const body = (await request.json()) as { mode?: string };
    if (body?.mode === "auto") mode = "auto";
  } catch {
    // Empty body = manual refresh (Refresh prices button).
  }

  try {
    const result =
      mode === "auto"
        ? await refreshStalePositionQuotes()
        : await refreshAllPositionQuotes();
    const quotes = [...result.quotes.values()];

    const didFetch = "didFetch" in result ? result.didFetch : true;

    if (quotesRefreshFailed(result.quotes) && allQuotesStale(quotes)) {
      return NextResponse.json(
        {
          error:
            "Market data provider rate-limited requests. Wait a few minutes, then try again.",
          rateLimited: true,
          quotes,
          didFetch,
        },
        { status: 429 },
      );
    }

    return NextResponse.json({
      quotes,
      didFetch,
      refreshed: result.refreshed,
      skipped: result.skipped,
    });
  } catch (error) {
    console.error(error);
    const message = error instanceof Error ? error.message : String(error);
    const cooldown = /please wait/i.test(message);
    if (cooldown && mode === "auto") {
      return NextResponse.json({
        quotes: [],
        didFetch: false,
        skippedDueToCooldown: true,
      });
    }
    await logProductionError("api/quotes", error);
    return NextResponse.json(
      {
        error: productionErrorMessage(error, "Failed to refresh quotes"),
        rateLimited: !cooldown,
      },
      { status: cooldown ? 200 : 429 },
    );
  }
}
