import {
  formatIsoDate,
  parseIsoDate,
  startOfMonth,
  startOfWeek,
} from "@/lib/dates";
import { formatDate } from "@/lib/format";
import type {
  DailyReturnRow,
  MonthlyReturnRow,
  WeeklyReturnRow,
} from "@/lib/returns";

export type YearlyReturnRow = {
  year: string;
  startValueEur: number;
  endValueEur: number;
  returnEur: number;
  returnPct: number;
};

export type PeriodMetric = {
  returnEur: number | null;
  returnPct: number | null;
};

export type CurrentPeriodSummaries = {
  today: PeriodMetric;
  week: PeriodMetric;
  month: PeriodMetric;
  year: PeriodMetric;
};

export type PerformancePoint = {
  date: string;
  label: string;
  cumulativePct: number;
  drawdownPct: number;
  positionsValueEur: number;
  dayReturnEur: number;
  dayReturnPct: number;
};

export type PeriodAnalytics = {
  series: PerformancePoint[];
  startDate: string | null;
  endDate: string | null;
  cumulativeReturnPct: number | null;
  totalMarketEur: number | null;
  positiveDays: number;
  negativeDays: number;
  flatDays: number;
  winRatePct: number | null;
  bestDay: DailyReturnRow | null;
  worstDay: DailyReturnRow | null;
  avgDailyPct: number | null;
  avgDailyEur: number | null;
  maxDrawdownPct: number | null;
  maxDrawdownDate: string | null;
  annualizedVolatility: number | null;
};

export type LiveDayInput = {
  date: string;
  startValueEur: number | null;
  endValueEur: number | null;
  returnEur: number | null;
  returnPct: number | null;
  inProgress: boolean;
};

export const FLAT_EUR_THRESHOLD = 0.005;

export function mergeDailyWithToday(
  daily: DailyReturnRow[],
  today: LiveDayInput,
): DailyReturnRow[] {
  const steps = [...daily].sort((a, b) => a.date.localeCompare(b.date));

  if (
    today.inProgress &&
    today.startValueEur != null &&
    today.endValueEur != null &&
    today.returnEur != null &&
    today.returnPct != null &&
    !steps.some((row) => row.date === today.date)
  ) {
    steps.push({
      date: today.date,
      startValueEur: today.startValueEur,
      endValueEur: today.endValueEur,
      returnEur: today.returnEur,
      returnPct: today.returnPct,
    });
  }

  return steps;
}

function aggregateSteps(rows: DailyReturnRow[]) {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const returnEur = sorted.reduce((sum, row) => sum + row.returnEur, 0);
  const returnPct =
    sorted.reduce((acc, row) => acc * (1 + row.returnPct), 1) - 1;
  return {
    startValueEur: first.startValueEur,
    endValueEur: last.endValueEur,
    returnEur,
    returnPct,
  };
}

export function aggregateWeeklyRows(steps: DailyReturnRow[]): WeeklyReturnRow[] {
  const byWeek = new Map<string, DailyReturnRow[]>();
  for (const row of steps) {
    const weekStart = formatIsoDate(startOfWeek(parseIsoDate(row.date), 1));
    const bucket = byWeek.get(weekStart) ?? [];
    bucket.push(row);
    byWeek.set(weekStart, bucket);
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([week, rows]) => ({ week, ...aggregateSteps(rows) }));
}

export function aggregateMonthlyRows(
  steps: DailyReturnRow[],
): MonthlyReturnRow[] {
  const byMonth = new Map<string, DailyReturnRow[]>();
  for (const row of steps) {
    const monthStart = formatIsoDate(startOfMonth(parseIsoDate(row.date)));
    const bucket = byMonth.get(monthStart) ?? [];
    bucket.push(row);
    byMonth.set(monthStart, bucket);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, rows]) => ({ month, ...aggregateSteps(rows) }));
}

export function aggregateYearlyRows(steps: DailyReturnRow[]): YearlyReturnRow[] {
  const byYear = new Map<string, DailyReturnRow[]>();
  for (const row of steps) {
    const year = row.date.slice(0, 4);
    const bucket = byYear.get(year) ?? [];
    bucket.push(row);
    byYear.set(year, bucket);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([year, rows]) => ({ year, ...aggregateSteps(rows) }));
}

function summarizeSlice(rows: DailyReturnRow[]): PeriodMetric {
  if (rows.length === 0) return { returnEur: null, returnPct: null };
  const { returnEur, returnPct } = aggregateSteps(rows);
  return { returnEur, returnPct };
}

export function getCurrentPeriodSummaries(
  allSteps: DailyReturnRow[],
  today: LiveDayInput,
): CurrentPeriodSummaries {
  const weekStart = formatIsoDate(startOfWeek(parseIsoDate(today.date), 1));
  const monthPrefix = today.date.slice(0, 7);
  const yearPrefix = today.date.slice(0, 4);

  const weekSteps = allSteps.filter((row) => row.date >= weekStart);
  const monthSteps = allSteps.filter((row) =>
    row.date.startsWith(monthPrefix),
  );
  const yearSteps = allSteps.filter((row) => row.date.startsWith(yearPrefix));

  return {
    today: { returnEur: today.returnEur, returnPct: today.returnPct },
    week: summarizeSlice(weekSteps),
    month: summarizeSlice(monthSteps),
    year: summarizeSlice(yearSteps),
  };
}

export function buildPeriodAnalytics(
  daily: DailyReturnRow[],
  today: LiveDayInput,
): PeriodAnalytics {
  const steps = mergeDailyWithToday(daily, today);
  return buildAnalyticsFromSteps(steps);
}

export function buildAnalyticsFromSteps(
  steps: DailyReturnRow[],
): PeriodAnalytics {
  if (steps.length === 0) {
    return {
      series: [],
      startDate: null,
      endDate: null,
      cumulativeReturnPct: null,
      totalMarketEur: null,
      positiveDays: 0,
      negativeDays: 0,
      flatDays: 0,
      winRatePct: null,
      bestDay: null,
      worstDay: null,
      avgDailyPct: null,
      avgDailyEur: null,
      maxDrawdownPct: null,
      maxDrawdownDate: null,
      annualizedVolatility: null,
    };
  }

  let index = 1;
  let peak = 1;
  let maxDrawdownPct = 0;
  let maxDrawdownDate: string | null = null;
  let totalMarketEur = 0;
  let positiveDays = 0;
  let negativeDays = 0;
  let flatDays = 0;

  let bestDay: DailyReturnRow = steps[0];
  let worstDay: DailyReturnRow = steps[0];
  const activeReturns: DailyReturnRow[] = [];

  const series: PerformancePoint[] = steps.map((step) => {
    index *= 1 + step.returnPct;
    if (index > peak) {
      peak = index;
    }
    const drawdownPct = peak > 0 ? index / peak - 1 : 0;
    if (drawdownPct < maxDrawdownPct) {
      maxDrawdownPct = drawdownPct;
      maxDrawdownDate = step.date;
    }

    totalMarketEur += step.returnEur;

    if (step.returnEur > FLAT_EUR_THRESHOLD) {
      positiveDays += 1;
      activeReturns.push(step);
    } else if (step.returnEur < -FLAT_EUR_THRESHOLD) {
      negativeDays += 1;
      activeReturns.push(step);
    } else {
      flatDays += 1;
    }

    if (step.returnPct > bestDay.returnPct) bestDay = step;
    if (step.returnPct < worstDay.returnPct) worstDay = step;

    return {
      date: step.date,
      label: formatDate(step.date),
      cumulativePct: index - 1,
      drawdownPct,
      positionsValueEur: step.endValueEur,
      dayReturnEur: step.returnEur,
      dayReturnPct: step.returnPct,
    };
  });

  const activeCount = positiveDays + negativeDays;
  const winRatePct = activeCount > 0 ? (positiveDays / activeCount) * 100 : null;

  const avgBase = activeReturns.length > 0 ? activeReturns : steps;
  const avgDailyPct =
    avgBase.reduce((sum, r) => sum + r.returnPct, 0) / avgBase.length;
  const avgDailyEur =
    avgBase.reduce((sum, r) => sum + r.returnEur, 0) / avgBase.length;

  let annualizedVolatility: number | null = null;
  if (activeReturns.length >= 5) {
    const mean =
      activeReturns.reduce((sum, r) => sum + r.returnPct, 0) /
      activeReturns.length;
    const variance =
      activeReturns.reduce((sum, r) => sum + (r.returnPct - mean) ** 2, 0) /
      (activeReturns.length - 1);
    annualizedVolatility = Math.sqrt(variance) * Math.sqrt(252);
  }

  return {
    series,
    startDate: steps[0].date,
    endDate: steps[steps.length - 1].date,
    cumulativeReturnPct: index - 1,
    totalMarketEur,
    positiveDays,
    negativeDays,
    flatDays,
    winRatePct,
    bestDay,
    worstDay,
    avgDailyPct,
    avgDailyEur,
    maxDrawdownPct,
    maxDrawdownDate,
    annualizedVolatility,
  };
}
