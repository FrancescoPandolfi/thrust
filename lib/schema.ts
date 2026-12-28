import {
  date,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  InvestmentPlanDocument,
  PlanReviewEntry,
  PlanTrancheProgress,
} from "./investment-plan-types";

export const categoryEnum = pgEnum("category", [
  "equity_etf",
  "etp_etc",
  "bond_etf",
  "crypto",
]);

export const userRoleEnum = pgEnum("user_role", ["admin", "viewer"]);

export const portfolioRoleEnum = pgEnum("portfolio_role", [
  "owner",
  "admin",
  "viewer",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name"),
  role: userRoleEnum("role").notNull().default("admin"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const portfolios = pgTable("portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdByUserId: uuid("created_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const portfolioMembers = pgTable(
  "portfolio_members",
  {
    portfolioId: uuid("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: portfolioRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.portfolioId, table.userId] })],
);

export const exchanges = pgTable("exchanges", {
  micCode: text("mic_code").primaryKey(),
  yahooSuffix: text("yahoo_suffix").notNull(),
  name: text("name"),
});

export const quoteSources = pgTable("quote_sources", {
  id: text("id").primaryKey(),
  symbol: text("symbol").notNull(),
  provider: text("provider").notNull(),
});

export const positions = pgTable("positions", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id")
    .notNull()
    .references(() => portfolios.id, { onDelete: "cascade" }),
  isin: text("isin"),
  /** Yahoo Finance ticker for ETFs (e.g. EMIM.AS); trading symbol for crypto. */
  symbol: text("symbol"),
  coingeckoId: text("coingecko_id"),
  title: text("title").notNull(),
  category: categoryEnum("category").notNull(),
  shares: numeric("shares", { precision: 18, scale: 6 }).notNull(),
  loadValueEur: numeric("load_value_eur", { precision: 18, scale: 2 }).notNull(),
  sortOrder: numeric("sort_order", { precision: 5, scale: 0 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const CASH_KINDS = [
  "checking",
  "deposit",
  "emergency",
  "other",
] as const;

export type CashKind = (typeof CASH_KINDS)[number];

export const cashBalances = pgTable("cash_balances", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  amountEur: numeric("amount_eur", { precision: 18, scale: 2 }).notNull(),
  kind: text("kind").$type<CashKind | null>(),
  interestRatePct: numeric("interest_rate_pct", { precision: 6, scale: 2 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const realEstateAssets = pgTable("real_estate_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  valueEur: numeric("value_eur", { precision: 18, scale: 2 }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const priceCache = pgTable(
  "price_cache",
  {
    isin: text("isin").notNull(),
    /** Yahoo symbol for ETFs; empty for crypto/FX cache rows. */
    quoteSymbol: text("quote_symbol").notNull().default(""),
    price: numeric("price", { precision: 18, scale: 8 }).notNull(),
    /** Close before the session of `price`, same currency; null when unknown. */
    previousClose: numeric("previous_close", { precision: 18, scale: 8 }),
    currency: text("currency").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.isin, table.quoteSymbol] })],
);

/** Capital added to or withdrawn from positions (positive = in, negative = out). */
export const capitalFlows = pgTable("capital_flows", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id")
    .notNull()
    .references(() => portfolios.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  amountEur: numeric("amount_eur", { precision: 18, scale: 2 }).notNull(),
  positionId: uuid("position_id").references(() => positions.id, {
    onDelete: "set null",
  }),
  /** Snapshot of position title at the time of the flow. */
  title: text("title"),
  /** Shares bought (+) or sold (−) in this operation. */
  sharesDelta: numeric("shares_delta", { precision: 18, scale: 6 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** One row per calendar day per portfolio: positions value at midnight Europe/Rome. */
export const dailySnapshots = pgTable(
  "daily_snapshots",
  {
    portfolioId: uuid("portfolio_id")
      .notNull()
      .references(() => portfolios.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    positionsValueEur: numeric("positions_value_eur", {
      precision: 18,
      scale: 2,
    }).notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.portfolioId, table.date] })],
);

/** One row per calendar day per user: personal cash and real estate at midnight Europe/Rome. */
export const userAssetSnapshots = pgTable(
  "user_asset_snapshots",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    cashValueEur: numeric("cash_value_eur", {
      precision: 18,
      scale: 2,
    }).notNull(),
    realEstateValueEur: numeric("real_estate_value_eur", {
      precision: 18,
      scale: 2,
    }).notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.date] })],
);

export const investmentPlans = pgTable("investment_plans", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  horizon: text("horizon").notNull(),
  sourceHash: text("source_hash").notNull(),
  planData: jsonb("plan_data").$type<InvestmentPlanDocument>().notNull(),
  checklistState: jsonb("checklist_state")
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  pacTranchesState: jsonb("pac_tranches_state")
    .$type<Record<string, PlanTrancheProgress>>()
    .notNull()
    .default({}),
  reviewLog: jsonb("review_log")
    .$type<PlanReviewEntry[]>()
    .notNull()
    .default([]),
  syncedAt: timestamp("synced_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Position = typeof positions.$inferSelect;
export type Exchange = typeof exchanges.$inferSelect;
export type QuoteSource = typeof quoteSources.$inferSelect;
export type CashBalance = typeof cashBalances.$inferSelect;
export type RealEstateAsset = typeof realEstateAssets.$inferSelect;
export type CapitalFlow = typeof capitalFlows.$inferSelect;
export type DailySnapshot = typeof dailySnapshots.$inferSelect;
export type InvestmentPlanRecord = typeof investmentPlans.$inferSelect;
export type Category = (typeof categoryEnum.enumValues)[number];
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type PortfolioRole = (typeof portfolioRoleEnum.enumValues)[number];
export type User = typeof users.$inferSelect;
export type Portfolio = typeof portfolios.$inferSelect;
export type PortfolioMember = typeof portfolioMembers.$inferSelect;
