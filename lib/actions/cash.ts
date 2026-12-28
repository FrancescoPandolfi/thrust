"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUserWriteAccess } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CASH_KINDS, cashBalances, type CashKind } from "@/lib/schema";
import { verifyCashOwnedByUser } from "@/lib/user-assets";

const NET_WORTH_PATH = "/net-worth";

function normalizeKind(kind?: string | null): CashKind | null {
  if (!kind) return null;
  return (CASH_KINDS as readonly string[]).includes(kind)
    ? (kind as CashKind)
    : null;
}

function normalizeInterestRate(rate?: number | null): string | null {
  if (rate == null || !Number.isFinite(rate) || rate < 0) return null;
  if (rate === 0) return null;
  return rate.toFixed(2);
}

export async function updateCashBalance(
  id: string,
  label: string,
  amountEur: number,
  options?: { kind?: CashKind | null; interestRatePct?: number | null },
) {
  const userId = await requireUserWriteAccess();
  const current = await verifyCashOwnedByUser(id, userId);
  if (!current) {
    throw new Error("Cash balance not found");
  }

  const db = getDb();
  await db
    .update(cashBalances)
    .set({
      label: label.trim(),
      amountEur: String(amountEur),
      kind: normalizeKind(options?.kind),
      interestRatePct: normalizeInterestRate(options?.interestRatePct),
      updatedAt: new Date(),
    })
    .where(eq(cashBalances.id, id));
  revalidatePath("/");
  revalidatePath(NET_WORTH_PATH);
}

export async function addCashBalance(
  label: string,
  amountEur: number,
  options?: { kind?: CashKind | null; interestRatePct?: number | null },
) {
  const userId = await requireUserWriteAccess();
  const db = getDb();
  await db.insert(cashBalances).values({
    userId,
    label: label.trim(),
    amountEur: String(amountEur),
    kind: normalizeKind(options?.kind),
    interestRatePct: normalizeInterestRate(options?.interestRatePct),
  });
  revalidatePath("/");
  revalidatePath(NET_WORTH_PATH);
}

export async function deleteCashBalance(id: string) {
  const userId = await requireUserWriteAccess();
  const current = await verifyCashOwnedByUser(id, userId);
  if (!current) {
    throw new Error("Cash balance not found");
  }

  const db = getDb();
  await db.delete(cashBalances).where(eq(cashBalances.id, id));
  revalidatePath("/");
  revalidatePath(NET_WORTH_PATH);
}
