export type NetWorthParts = {
  positionsEur: number;
  cashEur: number;
  realEstateEur: number;
};

export type NetWorthPoint = NetWorthParts & { date: string };

export type NetWorthSnapshotPoint = {
  date: string;
  positionsEur: number;
  cashEur: number | null;
  realEstateEur: number | null;
};

export type NetWorthIncludes = {
  cash: boolean;
  realEstate: boolean;
};

export const DEFAULT_NET_WORTH_INCLUDES: NetWorthIncludes = {
  cash: true,
  realEstate: true,
};

export function filterPointsForIncludes(
  snapshots: NetWorthSnapshotPoint[],
  includes: NetWorthIncludes = DEFAULT_NET_WORTH_INCLUDES,
): NetWorthPoint[] {
  const needsUserAssets = includes.cash || includes.realEstate;
  const result: NetWorthPoint[] = [];

  for (const snapshot of snapshots) {
    if (
      needsUserAssets &&
      (snapshot.cashEur === null || snapshot.realEstateEur === null)
    ) {
      continue;
    }
    result.push({
      date: snapshot.date,
      positionsEur: snapshot.positionsEur,
      cashEur: snapshot.cashEur ?? 0,
      realEstateEur: snapshot.realEstateEur ?? 0,
    });
  }

  return result;
}

export type NetWorthGrowthRow = {
  /** "yyyy-MM" for months, "yyyy" for years. */
  period: string;
  startDate: string;
  startValueEur: number;
  endValueEur: number;
  growthEur: number;
  /** Null when the period starts from zero. */
  growthPct: number | null;
  /** Change of each included part; together they add up to growthEur. */
  change: NetWorthParts;
};

export type NetWorthGrowthYear = NetWorthGrowthRow & {
  months: NetWorthGrowthRow[];
};

export function maskNetWorthParts(
  parts: NetWorthParts,
  includes: NetWorthIncludes = DEFAULT_NET_WORTH_INCLUDES,
): NetWorthParts {
  return {
    positionsEur: parts.positionsEur,
    cashEur: includes.cash ? parts.cashEur : 0,
    realEstateEur: includes.realEstate ? parts.realEstateEur : 0,
  };
}

export function totalNetWorthEur(
  parts: NetWorthParts,
  includes: NetWorthIncludes = DEFAULT_NET_WORTH_INCLUDES,
): number {
  const masked = maskNetWorthParts(parts, includes);
  return masked.positionsEur + masked.cashEur + masked.realEstateEur;
}

/** Each period runs from its first point to the next period's first point, or to live. */
function growthByPeriod(
  points: NetWorthPoint[],
  live: NetWorthParts,
  periodLength: number,
  includes: NetWorthIncludes,
): NetWorthGrowthRow[] {
  const starts = points.filter(
    (point, i) =>
      i === 0 ||
      point.date.slice(0, periodLength) !==
        points[i - 1].date.slice(0, periodLength),
  );

  const maskedLive = maskNetWorthParts(live, includes);

  return starts
    .map((startPoint, i): NetWorthGrowthRow => {
      const start = maskNetWorthParts(startPoint, includes);
      const end = starts[i + 1]
        ? maskNetWorthParts(starts[i + 1], includes)
        : maskedLive;
      const startValueEur =
        start.positionsEur + start.cashEur + start.realEstateEur;
      const endValueEur = end.positionsEur + end.cashEur + end.realEstateEur;
      const growthEur = endValueEur - startValueEur;
      return {
        period: startPoint.date.slice(0, periodLength),
        startDate: startPoint.date,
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
  includes: NetWorthIncludes = DEFAULT_NET_WORTH_INCLUDES,
): NetWorthGrowthYear[] {
  const months = growthByPeriod(points, live, 7, includes);
  return growthByPeriod(points, live, 4, includes).map((year) => ({
    ...year,
    months: months.filter((month) => month.period.startsWith(year.period)),
  }));
}
