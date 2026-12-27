import { InvestmentPlanView } from "@/components/InvestmentPlanView";
import { loadInvestmentPlanPageData } from "@/lib/investment-plan";

export const dynamic = "force-dynamic";

export default async function PianoPage() {
  const data = await loadInvestmentPlanPageData();
  return <InvestmentPlanView data={data} />;
}
