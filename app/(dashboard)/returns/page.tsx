import { ReturnsPageClient } from "@/components/ReturnsPageClient";
import {
  getSnapshotsForChart,
  getDailyReturns,
  getGrowthReport,
  getTodaySummary,
  getWeeklyReturns,
  getMonthlyReturns,
} from "@/lib/returns";
import { formatIsoDate, subDays } from "@/lib/dates";

export const dynamic = "force-dynamic";

function rangeToFrom(range: string | undefined): string | undefined {
  const now = new Date();
  switch (range) {
    case "1M":
      return formatIsoDate(subDays(now, 30));
    case "3M":
      return formatIsoDate(subDays(now, 90));
    case "6M":
      return formatIsoDate(subDays(now, 180));
    case "1Y":
      return formatIsoDate(subDays(now, 365));
    case "All":
      return "1970-01-01";
    default:
      return formatIsoDate(subDays(now, 90));
  }
}

type Props = {
  searchParams: Promise<{ range?: string }>;
};

export default async function ReturnsPage({ searchParams }: Props) {
  const params = await searchParams;
  const from = rangeToFrom(params.range);

  const todayPromise = getTodaySummary();
  const [today, growth, daily, weekly, monthly, chart] = await Promise.all([
    todayPromise,
    todayPromise.then((summary) => getGrowthReport(summary.endValueEur)),
    getDailyReturns(from),
    getWeeklyReturns(from),
    getMonthlyReturns(from),
    getSnapshotsForChart(from),
  ]);

  return (
    <ReturnsPageClient
      today={today}
      growth={growth}
      daily={daily}
      weekly={weekly}
      monthly={monthly}
      chart={chart}
    />
  );
}
