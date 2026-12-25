import { formatDate } from "@/lib/format";
import type { DailyReturnRow } from "@/lib/returns";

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

type LiveDayInput = {
  date: string;
  startValueEur: number | null;
  endValueEur: number | null;
  returnEur: number | null;
  returnPct: number | null;
  inProgress: boolean;
};

const FLAT_EUR_THRESHOLD = 0.005;

export function buildPeriodAnalytics(
  daily: DailyReturnRow[],
  today: LiveDayInput,
): PeriodAnalytics {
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
