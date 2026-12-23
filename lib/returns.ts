import { and, asc, desc, eq, gt, gte, inArray, lt, lte } from "drizzle-orm";
import {
  addDays,
  formatIsoDate,
  getRomeDate,
  parseIsoDate,
  startOfMonth,
  startOfWeek,
  subDays,
} from "./dates";
import {
  getCapitalFlowDetails,
  getNetFlowsByDate,
  type CapitalFlowDetail,
} from "./capital-flows";
import { getPortfolioContext } from "./auth";
import { computePortfolio } from "./calculations";
import { positionToInstrument, quoteKey, type Quote } from "./instruments";
import { getQuoteMap, hasMissingQuotes } from "./prices";
import { getDb } from "./db";
import { dailySnapshots, positions, type Position } from "./schema";

function toNum(v: string | number | null | undefined): number {
  if (v == null) return 0;
  return typeof v === "number" ? v : Number.parseFloat(v);
}

export type DailyReturnRow = {
  date: string;
  startValueEur: number;
  endValueEur: number;
  returnEur: number;
  returnPct: number;
};

export type WeeklyReturnRow = {
  week: string;
  startValueEur: number;
  endValueEur: number;
  returnEur: number;
  returnPct: number;
};

export type MonthlyReturnRow = {
  month: string;
  startValueEur: number;
  endValueEur: number;
  returnEur: number;
  returnPct: number;
};

function aggregateReturnRows(
  rows: DailyReturnRow[],
): Pick<
  WeeklyReturnRow,
  "startValueEur" | "endValueEur" | "returnEur" | "returnPct"
> {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const returnEur = rows.reduce((s, r) => s + r.returnEur, 0);
  const returnPct = rows.reduce((acc, r) => acc * (1 + r.returnPct), 1) - 1;
  return {
    startValueEur: first.startValueEur,
    endValueEur: last.endValueEur,
    returnEur,
    returnPct,
  };
}

export type ChartPoint = {
  date: string;
  positionsValueEur: number;
};

function defaultFromDate(): string {
  return formatIsoDate(subDays(new Date(), 90));
}

function computeDailyReturnRow(
  date: string,
  startValueEur: number,
  endValueEur: number,
  netFlowEur = 0,
): DailyReturnRow {
  const returnEur = endValueEur - startValueEur - netFlowEur;
  const returnPct = startValueEur > 0 ? returnEur / startValueEur : 0;
  return { date, startValueEur, endValueEur, returnEur, returnPct };
}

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

async function getSnapshotRowsForDate(date: string, portfolioIds: string[]) {
  const db = getDb();
  return db
    .select()
    .from(dailySnapshots)
    .where(
      and(
        eq(dailySnapshots.date, date),
        inArray(dailySnapshots.portfolioId, portfolioIds),
      ),
    );
}

/** Opening value for a day: sum today's snapshots; portfolios without a row count as 0. */
async function getOpeningValueEur(
  date: string,
  portfolioIds: string[],
): Promise<number | null> {
  const rows = await getSnapshotRowsForDate(date, portfolioIds);
  if (rows.length === 0) return null;

  const byPortfolio = new Map(
    rows.map((row) => [row.portfolioId, toNum(row.positionsValueEur)]),
  );
  let total = 0;
  for (const id of portfolioIds) {
    total += byPortfolio.get(id) ?? 0;
  }
  return total;
}

async function getPreviousSnapshot(beforeDate: string, portfolioIds: string[]) {
  const db = getDb();
  const rows = await db
    .select()
    .from(dailySnapshots)
    .where(
      and(
        lt(dailySnapshots.date, beforeDate),
        inArray(dailySnapshots.portfolioId, portfolioIds),
      ),
    )
    .orderBy(desc(dailySnapshots.date));

  if (rows.length === 0) return null;

  const latestDate = rows[0].date;
  const sameDayRows = rows.filter((row) => row.date === latestDate);
  const total = sameDayRows.reduce(
    (sum, row) => sum + toNum(row.positionsValueEur),
    0,
  );
  return { date: latestDate, positionsValueEur: total };
}

async function getNextSnapshot(afterDate: string, portfolioIds: string[]) {
  const db = getDb();
  const rows = await db
    .select()
    .from(dailySnapshots)
    .where(
      and(
        gt(dailySnapshots.date, afterDate),
        inArray(dailySnapshots.portfolioId, portfolioIds),
      ),
    )
    .orderBy(asc(dailySnapshots.date));

  if (rows.length === 0) return null;

  const earliestDate = rows[0].date;
  const sameDayRows = rows.filter((row) => row.date === earliestDate);
  const total = sameDayRows.reduce(
    (sum, row) => sum + toNum(row.positionsValueEur),
    0,
  );
  return { date: earliestDate, positionsValueEur: total };
}

async function getAggregatedSnapshotSeries(
  fromDate: string,
  toDate: string,
  portfolioIds: string[],
) {
  const db = getDb();
  const rows = await db
    .select()
    .from(dailySnapshots)
    .where(
      and(
        gte(dailySnapshots.date, fromDate),
        lte(dailySnapshots.date, toDate),
        inArray(dailySnapshots.portfolioId, portfolioIds),
      ),
    )
    .orderBy(asc(dailySnapshots.date));

  const byDate = new Map<string, number>();
  for (const row of rows) {
    byDate.set(
      row.date,
      (byDate.get(row.date) ?? 0) + toNum(row.positionsValueEur),
    );
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, positionsValueEur]) => ({ date, positionsValueEur }));
}

export async function getDailyReturns(
  from?: string,
  to?: string,
): Promise<DailyReturnRow[]> {
  const portfolioIds = await resolvePortfolioIds();
  const fromDate = from ?? defaultFromDate();
  const toDate = to ?? getRomeDate();
  const snapshotThrough = formatIsoDate(addDays(parseIsoDate(toDate), 1));

  const rows = await getAggregatedSnapshotSeries(
    fromDate,
    snapshotThrough,
    portfolioIds,
  );

  const flowsByDate = await getNetFlowsByDate(fromDate, toDate, portfolioIds);

  const returns: DailyReturnRow[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const startSnap = rows[i];
    const endSnap = rows[i + 1];
    if (startSnap.date < fromDate || startSnap.date > toDate) continue;

    returns.push(
      computeDailyReturnRow(
        startSnap.date,
        startSnap.positionsValueEur,
        endSnap.positionsValueEur,
        flowsByDate.get(startSnap.date) ?? 0,
      ),
    );
  }

  return returns.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getWeeklyReturns(
  from?: string,
  to?: string,
): Promise<WeeklyReturnRow[]> {
  const daily = await getDailyReturns(from, to);
  const byWeek = new Map<string, DailyReturnRow[]>();

  for (const row of daily) {
    const weekStart = formatIsoDate(
      startOfWeek(parseIsoDate(row.date), 1),
    );
    const group = byWeek.get(weekStart) ?? [];
    group.push(row);
    byWeek.set(weekStart, group);
  }

  return [...byWeek.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([week, rows]) => ({
      week,
      ...aggregateReturnRows(rows),
    }));
}

export async function getMonthlyReturns(
  from?: string,
  to?: string,
): Promise<MonthlyReturnRow[]> {
  const daily = await getDailyReturns(from, to);
  const byMonth = new Map<string, DailyReturnRow[]>();

  for (const row of daily) {
    const monthStart = formatIsoDate(startOfMonth(parseIsoDate(row.date)));
    const group = byMonth.get(monthStart) ?? [];
    group.push(row);
    byMonth.set(monthStart, group);
  }

  return [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, rows]) => ({
      month,
      ...aggregateReturnRows(rows),
    }));
}

export async function getSnapshotsForChart(
  from?: string,
  to?: string,
): Promise<ChartPoint[]> {
  const portfolioIds = await resolvePortfolioIds();
  const fromDate = from ?? defaultFromDate();
  const toDate = to ?? getRomeDate();

  const rows = await getAggregatedSnapshotSeries(fromDate, toDate, portfolioIds);
  return rows.map((row) => ({
    date: row.date,
    positionsValueEur: row.positionsValueEur,
  }));
}

export type GrowthRow = {
  /** "yyyy-MM" for months, "yyyy" for years. */
  period: string;
  startDate: string;
  startValueEur: number;
  endValueEur: number;
  /** End − start, including money added or withdrawn. */
  growthEur: number;
  /** Null when the period starts from zero. */
  growthPct: number | null;
  netFlowEur: number;
  /** Growth from price moves only (growth − net flows). */
  marketEur: number;
  /** Time-weighted, so deposits do not inflate it. */
  marketPct: number;
};

export type GrowthYear = GrowthRow & { months: GrowthRow[] };

type GrowthStep = DailyReturnRow & { netFlowEur: number };

function aggregateGrowth(period: string, steps: GrowthStep[]): GrowthRow {
  const { startValueEur, endValueEur, returnEur, returnPct } =
    aggregateReturnRows(steps);
  const growthEur = endValueEur - startValueEur;
  return {
    period,
    startDate: steps[0].date,
    startValueEur,
    endValueEur,
    growthEur,
    growthPct: startValueEur > 0 ? growthEur / startValueEur : null,
    netFlowEur: steps.reduce((sum, step) => sum + step.netFlowEur, 0),
    marketEur: returnEur,
    marketPct: returnPct,
  };
}

function groupByPeriod(
  steps: GrowthStep[],
  periodLength: number,
): [string, GrowthStep[]][] {
  const groups = new Map<string, GrowthStep[]>();
  for (const step of steps) {
    const period = step.date.slice(0, periodLength);
    const group = groups.get(period) ?? [];
    group.push(step);
    groups.set(period, group);
  }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a));
}

/**
 * Growth per month and year over the full history, newest first. The running
 * month and year end at the live value, so they include today.
 */
export async function getGrowthReport(
  liveValueEur: number,
): Promise<GrowthYear[]> {
  const portfolioIds = await resolvePortfolioIds();
  const today = getRomeDate();
  const [snapshots, flowsByDate] = await Promise.all([
    getAggregatedSnapshotSeries("1970-01-01", today, portfolioIds),
    getNetFlowsByDate("1970-01-01", today, portfolioIds),
  ]);

  const steps = snapshots.map((snapshot, i): GrowthStep => {
    const next = snapshots[i + 1];
    let netFlowEur = 0;
    for (const [date, amountEur] of flowsByDate) {
      // Ranges, not exact dates, so flows on a day without a snapshot still count.
      if (date >= snapshot.date && (!next || date < next.date)) {
        netFlowEur += amountEur;
      }
    }
    return {
      ...computeDailyReturnRow(
        snapshot.date,
        snapshot.positionsValueEur,
        next?.positionsValueEur ?? liveValueEur,
        netFlowEur,
      ),
      netFlowEur,
    };
  });

  return groupByPeriod(steps, 4).map(([year, yearSteps]) => ({
    ...aggregateGrowth(year, yearSteps),
    months: groupByPeriod(yearSteps, 7).map(([month, monthSteps]) =>
      aggregateGrowth(month, monthSteps),
    ),
  }));
}

export type TodayOpeningSource = "snapshot";

export type TodayAttributionRow = {
  positionId: string | null;
  title: string;
  overnightShares: number;
  boughtShares: number;
  soldShares: number;
  overnightEur: number | null;
  boughtTodayEur: number | null;
  soldTodayEur: number | null;
  totalEur: number | null;
};

/**
 * Position-level check that new investments stay coherent:
 * overnight ≈ qty_held_from_prior × (last − prevClose);
 * bought today ≈ mark − load (≈ 0 right after a buy);
 * sold today ≈ exit mark vs prevClose.
 */
function buildTodayAttribution(
  posRows: Position[],
  quotes: Map<string, Quote>,
  flowDetails: CapitalFlowDetail[],
): TodayAttributionRow[] {
  const flowsByPosition = new Map<string, CapitalFlowDetail[]>();
  for (const flow of flowDetails) {
    if (!flow.positionId) continue;
    const list = flowsByPosition.get(flow.positionId) ?? [];
    list.push(flow);
    flowsByPosition.set(flow.positionId, list);
  }

  const rows: TodayAttributionRow[] = [];

  for (const pos of posRows) {
    const quote = quotes.get(quoteKey(positionToInstrument(pos)));
    const sharesNow = toNum(pos.shares);
    const flows = flowsByPosition.get(pos.id) ?? [];
    let boughtShares = 0;
    let soldShares = 0;
    let buyAmountEur = 0;
    let sellAmountEur = 0;

    for (const flow of flows) {
      const delta = flow.sharesDelta ?? 0;
      if (delta > 0) {
        boughtShares += delta;
        buyAmountEur += flow.amountEur;
      } else if (delta < 0) {
        soldShares += Math.abs(delta);
        sellAmountEur += Math.abs(flow.amountEur);
      }
    }

    const overnightShares = Math.max(0, sharesNow - boughtShares);
    const lastEur = quote?.priceEur && quote.priceEur > 0 ? quote.priceEur : null;
    const prevEur =
      quote?.previousCloseEur && quote.previousCloseEur > 0
        ? quote.previousCloseEur
        : null;

    let overnightEur: number | null = null;
    let boughtTodayEur: number | null = null;
    let soldTodayEur: number | null = null;

    if (lastEur != null && prevEur != null) {
      overnightEur = overnightShares * (lastEur - prevEur);
      boughtTodayEur =
        boughtShares > 0 ? boughtShares * lastEur - buyAmountEur : 0;
      if (soldShares > 0) {
        const sellPriceEur = sellAmountEur / soldShares;
        soldTodayEur = soldShares * (sellPriceEur - prevEur);
      } else {
        soldTodayEur = 0;
      }
    } else if (boughtShares > 0 && lastEur != null) {
      boughtTodayEur = boughtShares * lastEur - buyAmountEur;
    }

    const parts = [overnightEur, boughtTodayEur, soldTodayEur];
    const totalEur = parts.every((p) => p != null)
      ? (overnightEur ?? 0) + (boughtTodayEur ?? 0) + (soldTodayEur ?? 0)
      : null;

    rows.push({
      positionId: pos.id,
      title: pos.title,
      overnightShares,
      boughtShares,
      soldShares,
      overnightEur,
      boughtTodayEur,
      soldTodayEur,
      totalEur,
    });
  }

  return rows.sort((a, b) => a.title.localeCompare(b.title));
}

export async function getTodaySummary() {
  const portfolioIds = await resolvePortfolioIds();
  const today = getRomeDate();

  const nextSnap = await getNextSnapshot(today, portfolioIds);

  const db = getDb();
  const posRows = await db
    .select()
    .from(positions)
    .where(inArray(positions.portfolioId, portfolioIds))
    .orderBy(positions.sortOrder);

  const instruments = posRows.map(positionToInstrument);
  let quotes: Map<string, Quote>;
  try {
    // Refresh only when stale — cooldown still applies (no force bypass).
    quotes = await getQuoteMap(instruments, { refresh: true });
    if (hasMissingQuotes([...quotes.values()])) {
      quotes = await getQuoteMap(instruments, { refresh: false });
    }
  } catch {
    quotes = await getQuoteMap(instruments, { refresh: false });
  }

  const { totals } = computePortfolio(posRows, [], quotes, false);
  const endValue = totals.positionsValueEur;

  // Bank-style book P&L: opening is today's SOD snapshot on prior holdings/marks,
  // never shares_now × prevClose (that breaks same-day investments).
  const startValue = await getOpeningValueEur(today, portfolioIds);
  const openingSource: TodayOpeningSource | null =
    startValue != null ? "snapshot" : null;

  const [flowsByDate, flowDetails] = await Promise.all([
    getNetFlowsByDate(today, today, portfolioIds),
    getCapitalFlowDetails(today, today, portfolioIds),
  ]);
  const netFlowEur = flowsByDate.get(today) ?? 0;

  let returnEur: number | null = null;
  let returnPct: number | null = null;
  if (startValue != null) {
    returnEur = endValue - startValue - netFlowEur;
    returnPct = startValue > 0 ? returnEur / startValue : 0;
  }

  const attribution = buildTodayAttribution(posRows, quotes, flowDetails);

  return {
    date: today,
    startValueEur: startValue,
    endValueEur: endValue,
    netFlowEur,
    returnEur,
    returnPct,
    inProgress: nextSnap == null,
    openingSource,
    attribution,
  };
}
