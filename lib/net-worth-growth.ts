import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getCurrentUserId } from "./auth";
import { getRomeDate } from "./dates";
import { getDb } from "./db";
import {
  buildNetWorthGrowth,
  type NetWorthGrowthRow,
  type NetWorthGrowthYear,
  type NetWorthIncludes,
  type NetWorthParts,
  type NetWorthPoint,
} from "./net-worth-calc";
import {
  cashBalances,
  dailySnapshots,
  realEstateAssets,
  userAssetSnapshots,
  users,
} from "./schema";

export {
  buildNetWorthGrowth,
  type NetWorthGrowthRow,
  type NetWorthGrowthYear,
  type NetWorthIncludes,
  type NetWorthParts,
  type NetWorthPoint,
};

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

/** Daily net worth points for the current user, over days where every part was saved. */
export async function getNetWorthPoints(
  portfolioIds: string[],
): Promise<NetWorthPoint[]> {
  const userId = await getCurrentUserId();
  if (!userId || portfolioIds.length === 0) return [];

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

  return rows.map((row) => ({
    date: row.date,
    positionsEur: Number.parseFloat(row.positions),
    cashEur: Number.parseFloat(row.cash),
    realEstateEur: Number.parseFloat(row.realEstate),
  }));
}

/** Net worth growth for the current user, over days where every part was saved. */
export async function getNetWorthGrowth(
  portfolioIds: string[],
  live: NetWorthParts,
): Promise<NetWorthGrowthYear[]> {
  const points = await getNetWorthPoints(portfolioIds);
  return buildNetWorthGrowth(points, live);
}
