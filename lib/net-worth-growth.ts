import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getCurrentUserId } from "./auth";
import { getRomeDate } from "./dates";
import { getDb } from "./db";
import {
  cashBalances,
  dailySnapshots,
  realEstateAssets,
  userAssetSnapshots,
  users,
} from "./schema";

export type NetWorthParts = {
  positionsEur: number;
  cashEur: number;
  realEstateEur: number;
};

export type NetWorthGrowthRow = {
  /** "yyyy-MM" for months, "yyyy" for years. */
  period: string;
  startDate: string;
  startValueEur: number;
  endValueEur: number;
  growthEur: number;
  /** Null when the period starts from zero. */
  growthPct: number | null;
  /** Change of each part; together they add up to growthEur. */
  change: NetWorthParts;
};

export type NetWorthGrowthYear = NetWorthGrowthRow & {
  months: NetWorthGrowthRow[];
};

type NetWorthPoint = NetWorthParts & { date: string };

/** Save today's cash and real estate totals for every user. */
export async function captureUserAssetSnapshots(): Promise<void> {
  const db = getDb();
  const date = getRomeDate();
  const [allUsers, cash, realEstate] = await Promise.all([
    db.select({ id: users.id }).from(users),
    db
      .select({
        userId: cashBalances.userId,
        total: sql<string>`sum(${cashBalances.amountEur})`,
      })
      .from(cashBalances)
      .groupBy(cashBalances.userId),
    db
      .select({
        userId: realEstateAssets.userId,
        total: sql<string>`sum(${realEstateAssets.valueEur})`,
      })
      .from(realEstateAssets)
      .groupBy(realEstateAssets.userId),
  ]);
  if (allUsers.length === 0) return;

  const cashByUser = new Map(cash.map((row) => [row.userId, row.total]));
  const realEstateByUser = new Map(
    realEstate.map((row) => [row.userId, row.total]),
  );

  await db
    .insert(userAssetSnapshots)
    .values(
      allUsers.map(({ id }) => ({
        userId: id,
        date,
        cashValueEur: cashByUser.get(id) ?? "0",
        realEstateValueEur: realEstateByUser.get(id) ?? "0",
      })),
    )
    .onConflictDoUpdate({
      target: [userAssetSnapshots.userId, userAssetSnapshots.date],
      set: {
        cashValueEur: sql`excluded.cash_value_eur`,
        realEstateValueEur: sql`excluded.real_estate_value_eur`,
        capturedAt: new Date(),
      },
    });
}

function totalEur(parts: NetWorthParts): number {
  return parts.positionsEur + parts.cashEur + parts.realEstateEur;
}

/** Each period runs from its first point to the next period's first point, or to live. */
function growthByPeriod(
  points: NetWorthPoint[],
  live: NetWorthParts,
  periodLength: number,
): NetWorthGrowthRow[] {
  const starts = points.filter(
    (point, i) =>
      i === 0 ||
      point.date.slice(0, periodLength) !==
        points[i - 1].date.slice(0, periodLength),
  );

  return starts
    .map((start, i): NetWorthGrowthRow => {
      const end = starts[i + 1] ?? live;
      const startValueEur = totalEur(start);
      const endValueEur = totalEur(end);
      const growthEur = endValueEur - startValueEur;
      return {
        period: start.date.slice(0, periodLength),
        startDate: start.date,
        startValueEur,
        endValueEur,
        growthEur,
        growthPct: startValueEur > 0 ? growthEur / startValueEur : null,
        change: {
          positionsEur: end.positionsEur - start.positionsEur,
          cashEur: end.cashEur - start.cashEur,
          realEstateEur: end.realEstateEur - start.realEstateEur,
        },
      };
    })
    .reverse();
}

export function buildNetWorthGrowth(
  points: NetWorthPoint[],
  live: NetWorthParts,
): NetWorthGrowthYear[] {
  const months = growthByPeriod(points, live, 7);
  return growthByPeriod(points, live, 4).map((year) => ({
    ...year,
    months: months.filter((month) => month.period.startsWith(year.period)),
  }));
}

/** Net worth growth for the current user, over days where every part was saved. */
export async function getNetWorthGrowth(
  portfolioIds: string[],
  live: NetWorthParts,
): Promise<NetWorthGrowthYear[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];

  const rows = await getDb()
    .select({
      date: userAssetSnapshots.date,
      cash: userAssetSnapshots.cashValueEur,
      realEstate: userAssetSnapshots.realEstateValueEur,
      positions: sql<string>`sum(${dailySnapshots.positionsValueEur})`,
    })
    .from(userAssetSnapshots)
    .innerJoin(
      dailySnapshots,
      and(
        eq(dailySnapshots.date, userAssetSnapshots.date),
        inArray(dailySnapshots.portfolioId, portfolioIds),
      ),
    )
    .where(eq(userAssetSnapshots.userId, userId))
    .groupBy(
      userAssetSnapshots.date,
      userAssetSnapshots.cashValueEur,
      userAssetSnapshots.realEstateValueEur,
    )
    .orderBy(asc(userAssetSnapshots.date));

  return buildNetWorthGrowth(
    rows.map((row) => ({
      date: row.date,
      positionsEur: Number.parseFloat(row.positions),
      cashEur: Number.parseFloat(row.cash),
      realEstateEur: Number.parseFloat(row.realEstate),
    })),
    live,
  );
}
