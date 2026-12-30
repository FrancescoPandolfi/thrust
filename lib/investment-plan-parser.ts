import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type {
  InvestmentPlanDocument,
  PlanChecklistItem,
  PlanInstrumentRole,
  PlanMilestone,
  PlanPacEntry,
  PlanPacEntryType,
  PlanParameters,
  PlanRuleSection,
  PlanTargetItem,
} from "./investment-plan-types";

export const DEFAULT_PLAN_DIR = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "investment-plan",
);

const REQUIRED_FILES = [
  "parametri.csv",
  "portafoglio_target.csv",
  "piano_pac.csv",
  "regole_gestione.md",
  "README.md",
] as const;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/** RFC-4180 style semicolon CSV parser supporting quoted fields. */
export function parseSemicolonCsv(content: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ";") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0];
  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      record[headers[i]] = cells[i] ?? "";
    }
    return record;
  });
}

function parseNumber(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(",", ".");
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseOptionalNumber(raw: string | undefined): number | null {
  if (!raw || raw.trim() === "") return null;
  const parsed = Number.parseFloat(raw.trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function parseList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split("|")
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  if (["si", "sì", "yes", "true", "1"].includes(normalized)) return true;
  if (["no", "false", "0"].includes(normalized)) return false;
  return fallback;
}

function parseMilestones(raw: string | undefined): PlanMilestone[] {
  if (!raw || raw.trim() === "") return [];
  const items: PlanMilestone[] = [];
  for (const part of raw.split("|")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const amountEur = parseOptionalNumber(trimmed.slice(0, colonIdx));
    const label = trimmed.slice(colonIdx + 1).trim();
    if (amountEur && amountEur > 0 && label) {
      items.push({ amountEur, label });
    }
  }
  return items.sort((a, b) => a.amountEur - b.amountEur);
}

function parseRole(raw: string | undefined): PlanInstrumentRole {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (
    normalized === "core" ||
    normalized === "build" ||
    normalized === "hold" ||
    normalized === "trim" ||
    normalized === "satellite"
  ) {
    return normalized;
  }
  return "hold";
}

function parsePacType(raw: string | undefined): PlanPacEntryType {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (
    normalized === "tranche" ||
    normalized === "ricorrente" ||
    normalized === "cadenza"
  ) {
    return normalized;
  }
  return "ricorrente";
}

function parseObjectivesFromReadme(markdown: string): string[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const objectives: string[] = [];
  let inSection = false;

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+(.+)$/);
    if (headingMatch) {
      inSection = /obiettiv/i.test(headingMatch[1]);
      continue;
    }
    if (!inSection) continue;

    const itemMatch = line.match(/^\s*(?:\d+\.|-)\s+(.+)$/);
    if (itemMatch) {
      objectives.push(itemMatch[1].trim());
    }
  }

  return objectives;
}

function parseRulesAndChecklist(markdown: string): {
  ruleSections: PlanRuleSection[];
  checklist: PlanChecklistItem[];
} {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const ruleSections: PlanRuleSection[] = [];
  const checklist: PlanChecklistItem[] = [];
  let currentSection: PlanRuleSection | null = null;

  for (const line of lines) {
    const headingMatch = line.match(/^##\s+(.+)$/);
    if (headingMatch) {
      const title = headingMatch[1].replace(/^\d+\.\s*/, "").trim();
      currentSection = {
        id: slugify(title) || `section-${ruleSections.length + 1}`,
        title,
        items: [],
      };
      ruleSections.push(currentSection);
      continue;
    }

    const checkMatch = line.match(/^\s*-\s*\[[ xX]\]\s+(.+)$/);
    if (checkMatch) {
      const label = checkMatch[1].trim();
      checklist.push({
        id: slugify(label) || `check-${checklist.length + 1}`,
        label,
      });
      continue;
    }

    const bulletMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (bulletMatch && currentSection) {
      currentSection.items.push(bulletMatch[1].trim());
    }
  }

  return {
    ruleSections: ruleSections.filter((section) => section.items.length > 0),
    checklist,
  };
}

export function computePlanSourceHash(planDir = DEFAULT_PLAN_DIR): string | null {
  for (const file of REQUIRED_FILES) {
    if (!existsSync(path.join(/*turbopackIgnore: true*/ planDir, file))) {
      return null;
    }
  }

  const hash = createHash("sha256");
  for (const file of REQUIRED_FILES) {
    const raw = readFileSync(
      path.join(/*turbopackIgnore: true*/ planDir, file),
      "utf8",
    ).replace(/\r\n/g, "\n");
    hash.update(`---${file}---\n`);
    hash.update(raw);
    hash.update("\n");
  }
  return hash.digest("hex");
}

export function parseLocalInvestmentPlan(planDir = DEFAULT_PLAN_DIR): {
  document: InvestmentPlanDocument;
  sourceHash: string;
} {
  for (const file of REQUIRED_FILES) {
    const fullPath = path.join(/*turbopackIgnore: true*/ planDir, file);
    if (!existsSync(fullPath)) {
      throw new Error(`File del piano mancante: ${fullPath}`);
    }
  }

  const parametriRaw = readFileSync(
    path.join(/*turbopackIgnore: true*/ planDir, "parametri.csv"),
    "utf8",
  );
  const targetsRaw = readFileSync(
    path.join(/*turbopackIgnore: true*/ planDir, "portafoglio_target.csv"),
    "utf8",
  );
  const pacRaw = readFileSync(
    path.join(/*turbopackIgnore: true*/ planDir, "piano_pac.csv"),
    "utf8",
  );
  const rulesRaw = readFileSync(
    path.join(/*turbopackIgnore: true*/ planDir, "regole_gestione.md"),
    "utf8",
  );
  const readmeRaw = readFileSync(
    path.join(/*turbopackIgnore: true*/ planDir, "README.md"),
    "utf8",
  );

  const paramMap = new Map<string, string>();
  for (const row of parseSemicolonCsv(parametriRaw)) {
    const key = row["Chiave"]?.trim();
    if (key) {
      paramMap.set(key, row["Valore"] ?? "");
    }
  }

  const parameters: PlanParameters = {
    title: paramMap.get("titolo_piano") || "Piano Portafoglio",
    horizon: paramMap.get("orizzonte") || "A tempo indeterminato",
    monthlyPacEur: parseNumber(paramMap.get("pac_mensile_eur"), 4000),
    cashReserveEur: parseNumber(paramMap.get("liquidita_riserva_eur"), 30000),
    maxDrawdownPct: parseNumber(paramMap.get("max_drawdown_pct"), 30),
    cryptoTargetPct: parseNumber(paramMap.get("crypto_target_pct"), 9),
    cryptoTrimPp: parseNumber(paramMap.get("crypto_riduzione_pp"), 2),
    cryptoOnlyWhenPositive: parseBool(paramMap.get("crypto_solo_in_positivo"), true),
    mfTargetPct: parseNumber(paramMap.get("mf_target_pct"), 5),
    mfBandMinPct: parseNumber(paramMap.get("mf_banda_min_pct"), 3.5),
    mfBandMinSoftPct: parseNumber(paramMap.get("mf_banda_min_soft_pct"), 4.0),
    mfBandMaxSoftPct: parseNumber(paramMap.get("mf_banda_max_soft_pct"), 6.5),
    mfBandMaxPct: parseNumber(paramMap.get("mf_banda_max_pct"), 7.0),
    pacOptionBNote: paramMap.get("pac_opzione_b_nota") || "",
    portfolioTargetEur: parseOptionalNumber(paramMap.get("target_portafoglio_eur")),
    monthlyIncomeTargetEur: parseOptionalNumber(
      paramMap.get("rendita_mensile_target_eur"),
    ),
    regimePacEur: parseOptionalNumber(paramMap.get("pac_regime_eur")),
    expectedRealReturnPct: parseOptionalNumber(
      paramMap.get("rendimento_reale_atteso_pct"),
    ),
    milestones: parseMilestones(paramMap.get("soglie_intermedie_eur")),
  };

  const targets: PlanTargetItem[] = parseSemicolonCsv(targetsRaw)
    .filter((row) => Boolean(row["Strumento"]))
    .map((row, index) => ({
      id: slugify(row["Strumento"]) || `target-${index + 1}`,
      instrument: row["Strumento"],
      category: row["Categoria"] || "Altro",
      role: parseRole(row["Ruolo"]),
      targetPct: parseNumber(row["Peso_Target_%"], 0),
      bandMinPct: parseOptionalNumber(row["Banda_Min_%"]),
      bandMaxPct: parseOptionalNumber(row["Banda_Max_%"]),
      matchIsins: parseList(row["Match_ISIN"]),
      matchTickers: parseList(row["Match_Ticker"]),
      note: row["Note"] || "",
    }));

  const targetSum = targets.reduce((sum, item) => sum + item.targetPct, 0);
  if (Math.abs(targetSum - 100) > 0.1) {
    throw new Error(
      `La somma di Peso_Target_% in portafoglio_target.csv e ${targetSum.toFixed(2)}% (deve essere 100%).`,
    );
  }

  const pacPlan: PlanPacEntry[] = parseSemicolonCsv(pacRaw)
    .filter((row) => Boolean(row["Fase"]))
    .map((row, index) => ({
      id: row["ID"] || slugify(`${row["Fase"]}-${index + 1}`),
      phase: row["Fase"],
      type: parsePacType(row["Tipo"]),
      budgetEur: parseNumber(row["Budget_PAC_EUR"], 0),
      managedFuturesEur: parseNumber(row["Managed_Futures_EUR"], 0),
      coreGlobalEur: parseNumber(row["Core_Globale_EUR"], 0),
      condition: row["Condizione"] || "",
      note: row["Note"] || "",
    }));

  const objectives = parseObjectivesFromReadme(readmeRaw);
  const { ruleSections, checklist } = parseRulesAndChecklist(rulesRaw);

  const sourceHash = computePlanSourceHash(planDir);
  if (!sourceHash) {
    throw new Error("Impossibile calcolare l'hash dei file del piano.");
  }

  return {
    document: {
      version: 1,
      parameters,
      objectives,
      targets,
      pacPlan,
      ruleSections,
      checklist,
      readmeMarkdown: readmeRaw.trim(),
      rulesMarkdown: rulesRaw.trim(),
    },
    sourceHash,
  };
}
