import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getCurrentUserId } from "./auth";
import { getRomeDate } from "./dates";
import { getDb } from "./db";
import {
  buildNetWorthGrowth,
  DEFAULT_NET_WORTH_INCLUDES,
  filterPointsForIncludes,
  type NetWorthGrowthRow,
  type NetWorthGrowthYear,
  type NetWorthIncludes,
  type NetWorthParts,
  type NetWorthPoint,
  type NetWorthSnapshotPoint,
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
  filterPointsForIncludes,
  type NetWorthGrowthRow,
  type NetWorthGrowthYear,
  type NetWorthIncludes,
  type NetWorthParts,
  type NetWorthPoint,
  type NetWorthSnapshotPoint,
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

/**
 * Daily net worth points for the current user.
 * Uses a LEFT JOIN from daily_snapshots so portfolio-only history is available
 * even before user_asset_snapshots started recording cash and real estate.
 */
export async function getNetWorthPoints(
  portfolioIds: string[],
): Promise<NetWorthSnapshotPoint[]> {
  const userId = await getCurrentUserId();
  if (!userId || portfolioIds.length === 0) return [];

  const rows = await getDb()
    .select({
      date: dailySnapshots.date,
      positions: sql<string>`sum(${dailySnapshots.positionsValueEur})`,
      cash: userAssetSnapshots.cashValueEur,
      realEstate: userAssetSnapshots.realEstateValueEur,
    })
    .from(dailySnapshots)
    .leftJoin(
      userAssetSnapshots,
      and(
        eq(userAssetSnapshots.date, dailySnapshots.date),
        eq(userAssetSnapshots.userId, userId),
      ),
    )
    .where(inArray(dailySnapshots.portfolioId, portfolioIds))
    .groupBy(
      dailySnapshots.date,
      userAssetSnapshots.cashValueEur,
      userAssetSnapshots.realEstateValueEur,
    )
    .orderBy(asc(dailySnapshots.date));

  return rows.map((row) => ({
    date: row.date,
    positionsEur: Number.parseFloat(row.positions),
    cashEur: row.cash != null ? Number.parseFloat(row.cash) : null,
    realEstateEur:
      row.realEstate != null ? Number.parseFloat(row.realEstate) : null,
  }));
}

/** Net worth growth for the current user, over days where every part was saved. */
export async function getNetWorthGrowth(
  portfolioIds: string[],
  live: NetWorthParts,
): Promise<NetWorthGrowthYear[]> {
  const snapshots = await getNetWorthPoints(portfolioIds);
  const points = filterPointsForIncludes(snapshots, DEFAULT_NET_WORTH_INCLUDES);
  return buildNetWorthGrowth(points, live);
}
