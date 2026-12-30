export type PlanInstrumentRole = "core" | "build" | "hold" | "trim" | "satellite";

export type PlanTargetItem = {
  id: string;
  instrument: string;
  category: string;
  role: PlanInstrumentRole;
  targetPct: number;
  bandMinPct: number | null;
  bandMaxPct: number | null;
  matchIsins: string[];
  matchTickers: string[];
  note: string;
};

export type PlanPacEntryType = "tranche" | "ricorrente" | "cadenza";

export type PlanPacEntry = {
  id: string;
  phase: string;
  type: PlanPacEntryType;
  budgetEur: number;
  managedFuturesEur: number;
  coreGlobalEur: number;
  condition: string;
  note: string;
};

export type PlanRuleSection = {
  id: string;
  title: string;
  items: string[];
};

export type PlanChecklistItem = {
  id: string;
  label: string;
};

export type PlanMilestone = {
  amountEur: number;
  label: string;
};

export type PlanParameters = {
  title: string;
  horizon: string;
  monthlyPacEur: number;
  cashReserveEur: number;
  maxDrawdownPct: number;
  cryptoTargetPct: number;
  cryptoTrimPp: number;
  cryptoOnlyWhenPositive: boolean;
  mfTargetPct: number;
  mfBandMinPct: number;
  mfBandMinSoftPct: number;
  mfBandMaxSoftPct: number;
  mfBandMaxPct: number;
  pacOptionBNote: string;
  portfolioTargetEur?: number | null;
  monthlyIncomeTargetEur?: number | null;
  regimePacEur?: number | null;
  expectedRealReturnPct?: number | null;
  milestones?: PlanMilestone[];
};

export type InvestmentPlanDocument = {
  version: number;
  parameters: PlanParameters;
  objectives: string[];
  targets: PlanTargetItem[];
  pacPlan: PlanPacEntry[];
  ruleSections: PlanRuleSection[];
  checklist: PlanChecklistItem[];
  readmeMarkdown: string;
  rulesMarkdown: string;
};

export type PlanTrancheProgress = {
  completed: boolean;
  completedAt?: string;
};

export type PlanReviewEntryType = "pac" | "semestrale" | "annuale" | "nota";

export type PlanReviewEntry = {
  id: string;
  date: string;
  type: PlanReviewEntryType;
  note: string;
};
