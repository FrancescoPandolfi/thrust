import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { asc, eq, inArray } from "drizzle-orm";
import {
  getCurrentUserId,
  getCurrentUserRole,
  listAccessiblePortfolios,
} from "@/lib/auth";
import { computePortfolio, type ComputedPosition } from "@/lib/calculations";
import { getDb } from "@/lib/db";
import { positionToInstrument } from "@/lib/instruments";
import type {
  InvestmentPlanDocument,
  PlanPacEntry,
  PlanReviewEntry,
  PlanTargetItem,
  PlanTrancheProgress,
} from "@/lib/investment-plan-types";
import { mergePositionsByInstrument } from "@/lib/portfolio";
import { getQuoteMap, getUsdPerEur } from "@/lib/prices";
import { investmentPlans, positions, users } from "@/lib/schema";
import { loadCurrentUserAssets } from "@/lib/user-assets";

export type MatchedPlanPosition = {
  title: string;
  symbol: string | null;
  isin: string | null;
  category: string;
  valueEur: number;
  loadValueEur: number;
  plEur: number;
  plPct: number;
  weightPct: number;
};

export type EvaluatedTargetRow = {
  target: PlanTargetItem;
  actualValueEur: number;
  actualLoadEur: number;
  actualPlEur: number;
  actualPlPct: number | null;
  actualWeightPct: number;
  targetValueEur: number;
  driftPp: number;
  driftEur: number;
  matchedPositions: MatchedPlanPosition[];
};

export type ManagedFuturesStatus = {
  target: PlanTargetItem | null;
  actualValueEur: number;
  actualWeightPct: number;
  targetPct: number;
  bandMinPct: number;
  bandMinSoftPct: number;
  bandMaxSoftPct: number;
  bandMaxPct: number;
  eurToTarget: number;
  eurToTargetWithInflow: number;
  status: "building" | "low_band" | "in_band" | "high_band" | "above_band";
};

export type CryptoRuleStatus = {
  totalCryptoValueEur: number;
  totalCryptoWeightPct: number;
  totalCryptoPlEur: number;
  totalCryptoPlPct: number | null;
  targetPct: number;
  excessPp: number;
  excessEur: number;
  trimTargetLabel: string;
  trimTargetWeightPct: number;
  trimTargetPct: number;
  trimTargetPlEur: number;
  trimTargetPlPct: number | null;
  suggestedTrimEur: number;
  onlyWhenPositive: boolean;
  status: "on_target" | "ready_to_trim" | "wait_positive";
};

export type PacAllocationItem = {
  label: string;
  role: string;
  amountEur: number;
  reason: string;
};

export type PacSuggestion = {
  activePhase: "build" | "rebalance" | "regime";
  phaseLabel: string;
  budgetEur: number;
  activeTranche: PlanPacEntry | null;
  completedTranchesCount: number;
  totalTranchesCount: number;
  allocations: PacAllocationItem[];
};

export type DrawdownAnalysis = {
  investedEur: number;
  cashEur: number;
  cashReserveTargetEur: number;
  cashDeltaEur: number;
  liquidWealthEur: number;
  maxDrawdownPct: number;
  globalFloorEur: number;
  portfolioFloorEur: number;
  sustainablePortfolioDrawdownPct: number;
};

export type GoalProgressAnalysis = {
  targetEur: number;
  currentEur: number;
  remainingEur: number;
  progressPct: number;
  reached: boolean;
  monthlyIncomeTargetEur: number | null;
  coveredMonthlyIncomeEur: number | null;
  regimePacEur: number;
  expectedRealReturnPct: number;
  milestones: {
    amountEur: number;
    label: string;
    reached: boolean;
    remainingEur: number;
    pctOfTarget: number;
  }[];
  nextMilestone: {
    amountEur: number;
    label: string;
    remainingEur: number;
  } | null;
};

export type EvaluatedInvestmentPlan = {
  hasPlan: true;
  syncedAt: string;
  sourceHash: string;
  localUnsyncedChanges: boolean;
  portfolioCount: number;
  portfolioNames: string[];
  readOnly: boolean;
  document: InvestmentPlanDocument;
  checklistState: Record<string, boolean>;
  pacTranchesState: Record<string, PlanTrancheProgress>;
  reviewLog: PlanReviewEntry[];
  rows: EvaluatedTargetRow[];
  unplannedPositions: MatchedPlanPosition[];
  unplannedTotalEur: number;
  unplannedTotalWeightPct: number;
  totals: {
    investedEur: number;
    loadEur: number;
    plEur: number;
    plPct: number;
    cashEur: number;
    realEstateEur: number;
    targetSumPct: number;
  };
  managedFutures: ManagedFuturesStatus;
  cryptoRule: CryptoRuleStatus;
  pacSuggestion: PacSuggestion;
  drawdown: DrawdownAnalysis;
  goalProgress: GoalProgressAnalysis | null;
};

export type MissingInvestmentPlan = {
  hasPlan: false;
  localPlanExists: boolean;
  readOnly: boolean;
};

export type InvestmentPlanPageData =
  | EvaluatedInvestmentPlan
  | MissingInvestmentPlan;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function baseTicker(symbol: string | null): string {
  if (!symbol) return "";
  return symbol.trim().toUpperCase().split(".")[0] ?? "";
}

function positionMatchScore(
  pos: ComputedPosition,
  target: PlanTargetItem,
): number {
  const posIsin = pos.isin?.trim().toUpperCase() ?? "";
  if (posIsin && target.matchIsins.includes(posIsin)) {
    return 100;
  }

  const posSymbolFull = pos.symbol?.trim().toUpperCase() ?? "";
  const posSymbolBase = baseTicker(pos.symbol);
  for (const ticker of target.matchTickers) {
    if (posSymbolFull === ticker || posSymbolBase === ticker) {
      return 80;
    }
  }

  const normTitle = normalizeText(pos.title);
  const normInstrument = normalizeText(
    target.instrument.replace(/\([^)]*\)/g, ""),
  );

  for (const ticker of target.matchTickers) {
    if (ticker.length >= 3 && normTitle.includes(ticker.toLowerCase())) {
      return 60;
    }
  }

  if (
    normInstrument.length >= 4 &&
    (normTitle.includes(normInstrument) || normInstrument.includes(normTitle))
  ) {
    return 40;
  }

  return 0;
}

function isCryptoPosition(pos: MatchedPlanPosition): boolean {
  if (pos.category === "crypto") return true;
  const hay = normalizeText(`${pos.title} ${pos.symbol ?? ""}`);
  return /\b(bitcoin|btc|ethereum|eth|solana|sol|xrp|ripple|crypto)\b/.test(hay);
}

function roundToStep(value: number, step = 50): number {
  return Math.round(value / step) * step;
}

function splitCoreBudget(
  coreBudgetEur: number,
  coreRows: EvaluatedTargetRow[],
  newTotalInvestedEur: number,
): PacAllocationItem[] {
  if (coreBudgetEur <= 0 || coreRows.length === 0) return [];

  if (coreRows.length === 1) {
    return [
      {
        label: coreRows[0].target.instrument,
        role: "Core",
        amountEur: coreBudgetEur,
        reason: "Unico strumento Core del piano",
      },
    ];
  }

  const shortfalls = coreRows.map((row) => ({
    row,
    shortfall: Math.max(
      0,
      newTotalInvestedEur * (row.target.targetPct / 100) - row.actualValueEur,
    ),
  }));

  const totalShortfall = shortfalls.reduce((sum, s) => sum + s.shortfall, 0);
  const totalTargetPct = coreRows.reduce((sum, r) => sum + r.target.targetPct, 0);

  const weights = shortfalls.map((item) =>
    totalShortfall > 0
      ? item.shortfall / totalShortfall
      : totalTargetPct > 0
        ? item.row.target.targetPct / totalTargetPct
        : 1 / coreRows.length,
  );

  const rawAmounts = weights.map((w) => roundToStep(coreBudgetEur * w, 50));
  const diff = coreBudgetEur - rawAmounts.reduce((s, a) => s + a, 0);
  if (diff !== 0) {
    let maxIdx = 0;
    for (let i = 1; i < weights.length; i++) {
      if (weights[i] > weights[maxIdx]) maxIdx = i;
    }
    rawAmounts[maxIdx] = Math.max(0, rawAmounts[maxIdx] + diff);
  }

  return coreRows
    .map((row, idx) => ({
      label: row.target.instrument,
      role: "Core",
      amountEur: rawAmounts[idx],
      reason:
        totalShortfall > 0
          ? `Riduce scostamento verso target ${row.target.targetPct.toFixed(0)}%`
          : `Proporzionale al peso target (${row.target.targetPct.toFixed(0)}%)`,
    }))
    .filter((item) => item.amountEur > 0);
}

async function loadPlanRecordForCurrentUser(
  userId: string,
  role: "admin" | "viewer" | null,
) {
  const db = getDb();
  const [own] = await db
    .select()
    .from(investmentPlans)
    .where(eq(investmentPlans.userId, userId))
    .limit(1);
  if (own) return own;

  if (role === "viewer") {
    const [adminUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, "admin"))
      .orderBy(asc(users.createdAt))
      .limit(1);
    if (adminUser) {
      const [adminPlan] = await db
        .select()
        .from(investmentPlans)
        .where(eq(investmentPlans.userId, adminUser.id))
        .limit(1);
      if (adminPlan) return adminPlan;
    }
  }

  return null;
}

const DEV_PLAN_FILES = [
  "parametri.csv",
  "portafoglio_target.csv",
  "piano_pac.csv",
  "regole_gestione.md",
  "README.md",
] as const;

function getDevLocalPlanHash(): string | null {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }
  const baseDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "investment-plan");
  for (const file of DEV_PLAN_FILES) {
    if (!existsSync(path.join(/*turbopackIgnore: true*/ baseDir, file))) {
      return null;
    }
  }
  const hash = createHash("sha256");
  for (const file of DEV_PLAN_FILES) {
    const raw = readFileSync(
      path.join(/*turbopackIgnore: true*/ baseDir, file),
      "utf8",
    ).replace(/\r\n/g, "\n");
    hash.update(`---${file}---\n`);
    hash.update(raw);
    hash.update("\n");
  }
  return hash.digest("hex");
}

export async function loadInvestmentPlanPageData(): Promise<InvestmentPlanPageData> {
  const [userId, role, portfolios] = await Promise.all([
    getCurrentUserId(),
    getCurrentUserRole(),
    listAccessiblePortfolios(),
  ]);

  if (!userId) {
    throw new Error("Unauthorized");
  }

  const readOnly = role === "viewer";
  const localHash = getDevLocalPlanHash();
  const planRecord = await loadPlanRecordForCurrentUser(userId, role);

  if (!planRecord) {
    return {
      hasPlan: false,
      localPlanExists: localHash !== null,
      readOnly,
    };
  }

  const db = getDb();
  const portfolioIds = portfolios.map((p) => p.id);

  const [{ cash: cashRows, realEstate: realEstateRows }, posRows] =
    await Promise.all([
      loadCurrentUserAssets(),
      portfolioIds.length > 0
        ? db
            .select()
            .from(positions)
            .where(inArray(positions.portfolioId, portfolioIds))
            .orderBy(positions.sortOrder)
        : Promise.resolve([]),
    ]);

  const mergedPositions =
    portfolioIds.length > 1 ? mergePositionsByInstrument(posRows) : posRows;

  const instruments = mergedPositions.map(positionToInstrument);
  const [quotes, usdPerEur] = await Promise.all([
    getQuoteMap(instruments, { refresh: true }),
    getUsdPerEur(),
  ]);

  const { positions: computedPositions, totals } = computePortfolio(
    mergedPositions,
    cashRows,
    quotes,
    true,
    usdPerEur,
    realEstateRows,
  );

  const document = planRecord.planData;
  const params = document.parameters;
  const investedEur = totals.positionsValueEur;

  // Match each live position to its best target row
  const matchedByTargetId = new Map<string, ComputedPosition[]>();
  for (const target of document.targets) {
    matchedByTargetId.set(target.id, []);
  }
  const unplannedRaw: ComputedPosition[] = [];

  for (const pos of computedPositions) {
    let bestTarget: PlanTargetItem | null = null;
    let bestScore = 0;

    for (const target of document.targets) {
      const score = positionMatchScore(pos, target);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = target;
      }
    }

    if (bestTarget && bestScore > 0) {
      matchedByTargetId.get(bestTarget.id)?.push(pos);
    } else {
      unplannedRaw.push(pos);
    }
  }

  const toMatchedSummary = (pos: ComputedPosition): MatchedPlanPosition => ({
    title: pos.title,
    symbol: pos.symbol,
    isin: pos.isin,
    category: pos.category,
    valueEur: pos.valueEur,
    loadValueEur: Number.parseFloat(String(pos.loadValueEur)),
    plEur: pos.plEur,
    plPct: pos.plPct,
    weightPct: pos.weightPct,
  });

  const rows: EvaluatedTargetRow[] = document.targets.map((target) => {
    const matched = (matchedByTargetId.get(target.id) ?? []).map(toMatchedSummary);
    const actualValueEur = matched.reduce((sum, p) => sum + p.valueEur, 0);
    const actualLoadEur = matched.reduce((sum, p) => sum + p.loadValueEur, 0);
    const actualPlEur = actualValueEur - actualLoadEur;
    const actualPlPct =
      actualLoadEur > 0 ? actualValueEur / actualLoadEur - 1 : null;
    const actualWeightPct =
      investedEur > 0 ? (actualValueEur / investedEur) * 100 : 0;
    const targetValueEur = investedEur * (target.targetPct / 100);
    const driftPp = actualWeightPct - target.targetPct;
    const driftEur = actualValueEur - targetValueEur;

    return {
      target,
      actualValueEur,
      actualLoadEur,
      actualPlEur,
      actualPlPct,
      actualWeightPct,
      targetValueEur,
      driftPp,
      driftEur,
      matchedPositions: matched,
    };
  });

  const unplannedPositions = unplannedRaw.map(toMatchedSummary);
  const unplannedTotalEur = unplannedPositions.reduce(
    (sum, p) => sum + p.valueEur,
    0,
  );
  const unplannedTotalWeightPct =
    investedEur > 0 ? (unplannedTotalEur / investedEur) * 100 : 0;

  // Managed Futures status
  const mfRow =
    rows.find((r) => r.target.role === "build") ??
    rows.find((r) => /managed futures/i.test(r.target.instrument)) ??
    null;
  const mfActualValueEur = mfRow?.actualValueEur ?? 0;
  const mfActualWeightPct = mfRow?.actualWeightPct ?? 0;
  const mfTargetPct = mfRow?.target.targetPct ?? params.mfTargetPct;
  const mfBandMinPct = mfRow?.target.bandMinPct ?? params.mfBandMinPct;
  const mfBandMinSoftPct = params.mfBandMinSoftPct;
  const mfBandMaxSoftPct = mfRow?.target.bandMaxPct ?? params.mfBandMaxSoftPct;
  const mfBandMaxPct = params.mfBandMaxPct;

  const eurToTarget = Math.max(
    0,
    investedEur * (mfTargetPct / 100) - mfActualValueEur,
  );
  const targetRatio = mfTargetPct / 100;
  const eurToTargetWithInflow =
    targetRatio < 1
      ? Math.max(0, (targetRatio * investedEur - mfActualValueEur) / (1 - targetRatio))
      : eurToTarget;

  let mfStatus: ManagedFuturesStatus["status"] = "in_band";
  if (mfActualWeightPct < mfBandMinPct) {
    mfStatus = "building";
  } else if (mfActualWeightPct < mfBandMinSoftPct) {
    mfStatus = "low_band";
  } else if (mfActualWeightPct <= mfBandMaxSoftPct) {
    mfStatus = "in_band";
  } else if (mfActualWeightPct <= mfBandMaxPct) {
    mfStatus = "high_band";
  } else {
    mfStatus = "above_band";
  }

  const managedFutures: ManagedFuturesStatus = {
    target: mfRow?.target ?? null,
    actualValueEur: mfActualValueEur,
    actualWeightPct: mfActualWeightPct,
    targetPct: mfTargetPct,
    bandMinPct: mfBandMinPct,
    bandMinSoftPct: mfBandMinSoftPct,
    bandMaxSoftPct: mfBandMaxSoftPct,
    bandMaxPct: mfBandMaxPct,
    eurToTarget,
    eurToTargetWithInflow,
    status: mfStatus,
  };

  // Crypto rule status
  const plannedCryptoRows = rows.filter(
    (r) => /crypto/i.test(r.target.category) || r.target.role === "trim",
  );
  const unplannedCrypto = unplannedPositions.filter(isCryptoPosition);
  const totalCryptoValueEur =
    plannedCryptoRows.reduce((sum, r) => sum + r.actualValueEur, 0) +
    unplannedCrypto.reduce((sum, p) => sum + p.valueEur, 0);
  const totalCryptoLoadEur =
    plannedCryptoRows.reduce((sum, r) => sum + r.actualLoadEur, 0) +
    unplannedCrypto.reduce((sum, p) => sum + p.loadValueEur, 0);
  const totalCryptoPlEur = totalCryptoValueEur - totalCryptoLoadEur;
  const totalCryptoPlPct =
    totalCryptoLoadEur > 0 ? totalCryptoValueEur / totalCryptoLoadEur - 1 : null;
  const totalCryptoWeightPct =
    investedEur > 0 ? (totalCryptoValueEur / investedEur) * 100 : 0;

  const trimRow =
    rows.find((r) => r.target.role === "trim") ?? plannedCryptoRows[0] ?? null;
  const cryptoExcessPp = totalCryptoWeightPct - params.cryptoTargetPct;
  const cryptoExcessEur = Math.max(
    0,
    totalCryptoValueEur - investedEur * (params.cryptoTargetPct / 100),
  );
  const maxTrimCapEur = investedEur * (params.cryptoTrimPp / 100);
  const suggestedTrimEur =
    cryptoExcessEur > 0 ? Math.min(cryptoExcessEur, maxTrimCapEur) : 0;

  const trimReferencePlEur = trimRow ? trimRow.actualPlEur : totalCryptoPlEur;
  let cryptoStatus: CryptoRuleStatus["status"] = "on_target";
  if (cryptoExcessPp > 0.25) {
    cryptoStatus =
      !params.cryptoOnlyWhenPositive || trimReferencePlEur > 0
        ? "ready_to_trim"
        : "wait_positive";
  }

  const cryptoRule: CryptoRuleStatus = {
    totalCryptoValueEur,
    totalCryptoWeightPct,
    totalCryptoPlEur,
    totalCryptoPlPct,
    targetPct: params.cryptoTargetPct,
    excessPp: cryptoExcessPp,
    excessEur: cryptoExcessEur,
    trimTargetLabel: trimRow?.target.instrument ?? "Crypto",
    trimTargetWeightPct: trimRow?.actualWeightPct ?? totalCryptoWeightPct,
    trimTargetPct: trimRow?.target.targetPct ?? params.cryptoTargetPct,
    trimTargetPlEur: trimRow?.actualPlEur ?? totalCryptoPlEur,
    trimTargetPlPct: trimRow?.actualPlPct ?? totalCryptoPlPct,
    suggestedTrimEur,
    onlyWhenPositive: params.cryptoOnlyWhenPositive,
    status: cryptoStatus,
  };

  // Monthly PAC suggestion
  const tranches = document.pacPlan.filter((entry) => entry.type === "tranche");
  const pacTranchesState = planRecord.pacTranchesState ?? {};
  const completedTranchesCount = tranches.filter(
    (tranche) => pacTranchesState[tranche.id]?.completed,
  ).length;
  const nextTranche =
    tranches.find((tranche) => !pacTranchesState[tranche.id]?.completed) ?? null;

  const coreRows = rows.filter((r) => r.target.role === "core");
  const budgetEur = params.monthlyPacEur;
  const newTotalInvestedEur = investedEur + budgetEur;

  let activePhase: PacSuggestion["activePhase"] = "regime";
  let phaseLabel = "Fase 2 · Regime Ordinario";
  let allocations: PacAllocationItem[] = [];

  if (nextTranche && mfActualWeightPct < mfTargetPct - 0.25) {
    activePhase = "build";
    phaseLabel = `Fase 1 · ${nextTranche.phase}`;
    const mfAmount = nextTranche.managedFuturesEur;
    const coreAmount = nextTranche.coreGlobalEur;
    if (mfAmount > 0) {
      allocations.push({
        label: mfRow?.target.instrument ?? "Managed Futures",
        role: "Costruzione",
        amountEur: mfAmount,
        reason: nextTranche.note || "Tranche di costruzione quota 5%",
      });
    }
    if (coreAmount > 0) {
      allocations.push(
        ...splitCoreBudget(coreAmount, coreRows, newTotalInvestedEur),
      );
    }
  } else if (mfActualWeightPct < mfBandMinSoftPct && mfRow) {
    activePhase = "rebalance";
    phaseLabel = `Ribilanciamento Banda ${mfRow.target.instrument}`;
    const mfTargetAfterPac = newTotalInvestedEur * (mfTargetPct / 100);
    const mfNeed = Math.max(0, mfTargetAfterPac - mfActualValueEur);
    const mfAlloc = Math.min(budgetEur, Math.max(500, roundToStep(mfNeed, 50)));
    const coreAlloc = Math.max(0, budgetEur - mfAlloc);

    allocations.push({
      label: mfRow.target.instrument,
      role: "Banda bassa",
      amountEur: mfAlloc,
      reason: `Peso attuale ${mfActualWeightPct.toFixed(1)}% sotto soglia ${mfBandMinSoftPct.toFixed(1)}%`,
    });
    if (coreAlloc > 0) {
      allocations.push(
        ...splitCoreBudget(coreAlloc, coreRows, newTotalInvestedEur),
      );
    }
  } else {
    activePhase = "regime";
    phaseLabel = "Fase 2 · Regime Ordinario (Core Globale)";
    allocations = splitCoreBudget(budgetEur, coreRows, newTotalInvestedEur);
  }

  const pacSuggestion: PacSuggestion = {
    activePhase,
    phaseLabel,
    budgetEur: nextTranche && activePhase === "build" ? nextTranche.budgetEur : budgetEur,
    activeTranche: activePhase === "build" ? nextTranche : null,
    completedTranchesCount,
    totalTranchesCount: tranches.length,
    allocations,
  };

  // Dynamic Drawdown Analysis
  const cashEur = totals.cashValueEur;
  const liquidWealthEur = investedEur + cashEur;
  const globalFloorEur = liquidWealthEur * (1 - params.maxDrawdownPct / 100);
  const portfolioFloorEur = Math.max(0, globalFloorEur - cashEur);
  const sustainablePortfolioDrawdownPct =
    investedEur > 0
      ? ((portfolioFloorEur - investedEur) / investedEur) * 100
      : -params.maxDrawdownPct;

  const drawdown: DrawdownAnalysis = {
    investedEur,
    cashEur,
    cashReserveTargetEur: params.cashReserveEur,
    cashDeltaEur: cashEur - params.cashReserveEur,
    liquidWealthEur,
    maxDrawdownPct: params.maxDrawdownPct,
    globalFloorEur,
    portfolioFloorEur,
    sustainablePortfolioDrawdownPct,
  };

  // Portfolio Goal Progress Analysis
  let goalProgress: GoalProgressAnalysis | null = null;
  const targetEur = params.portfolioTargetEur ?? null;
  if (targetEur && targetEur > 0) {
    const remainingEur = Math.max(0, targetEur - investedEur);
    const rawProgressPct = (investedEur / targetEur) * 100;
    const progressPct = Math.min(100, Math.max(0, rawProgressPct));
    const monthlyIncomeTargetEur = params.monthlyIncomeTargetEur ?? null;
    const coveredMonthlyIncomeEur =
      monthlyIncomeTargetEur && monthlyIncomeTargetEur > 0
        ? (investedEur / targetEur) * monthlyIncomeTargetEur
        : null;
    const regimePacEur =
      params.regimePacEur && params.regimePacEur > 0
        ? params.regimePacEur
        : params.monthlyPacEur;
    const expectedRealReturnPct =
      params.expectedRealReturnPct != null && params.expectedRealReturnPct >= 0
        ? params.expectedRealReturnPct
        : 5;

    const milestones = (params.milestones ?? [])
      .filter((m) => m.amountEur > 0 && m.amountEur < targetEur)
      .map((m) => ({
        amountEur: m.amountEur,
        label: m.label,
        reached: investedEur >= m.amountEur,
        remainingEur: Math.max(0, m.amountEur - investedEur),
        pctOfTarget: (m.amountEur / targetEur) * 100,
      }));

    const nextMilestoneItem = milestones.find((m) => !m.reached) ?? null;

    goalProgress = {
      targetEur,
      currentEur: investedEur,
      remainingEur,
      progressPct,
      reached: investedEur >= targetEur,
      monthlyIncomeTargetEur,
      coveredMonthlyIncomeEur,
      regimePacEur,
      expectedRealReturnPct,
      milestones,
      nextMilestone: nextMilestoneItem
        ? {
            amountEur: nextMilestoneItem.amountEur,
            label: nextMilestoneItem.label,
            remainingEur: nextMilestoneItem.remainingEur,
          }
        : null,
    };
  }

  return {
    hasPlan: true,
    syncedAt: planRecord.syncedAt.toISOString(),
    sourceHash: planRecord.sourceHash,
    localUnsyncedChanges: localHash !== null && localHash !== planRecord.sourceHash,
    portfolioCount: portfolios.length,
    portfolioNames: portfolios.map((p) => p.name),
    readOnly,
    document,
    checklistState: planRecord.checklistState ?? {},
    pacTranchesState,
    reviewLog: planRecord.reviewLog ?? [],
    rows,
    unplannedPositions,
    unplannedTotalEur,
    unplannedTotalWeightPct,
    totals: {
      investedEur,
      loadEur: totals.totalLoadEur,
      plEur: totals.totalPlEur,
      plPct: totals.totalPlPct,
      cashEur,
      realEstateEur: totals.realEstateValueEur,
      targetSumPct: document.targets.reduce((sum, t) => sum + t.targetPct, 0),
    },
    managedFutures,
    cryptoRule,
    pacSuggestion,
    drawdown,
    goalProgress,
  };
}
