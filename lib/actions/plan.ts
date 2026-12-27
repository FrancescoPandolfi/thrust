"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { requireUserWriteAccess } from "@/lib/auth";
import { getRomeDate } from "@/lib/dates";
import { getDb } from "@/lib/db";
import type {
  PlanReviewEntry,
  PlanReviewEntryType,
} from "@/lib/investment-plan-types";
import { investmentPlans } from "@/lib/schema";

const PLAN_PATH = "/piano";

async function loadOwnedPlan(userId: string) {
  const db = getDb();
  const [plan] = await db
    .select()
    .from(investmentPlans)
    .where(eq(investmentPlans.userId, userId))
    .limit(1);
  if (!plan) {
    throw new Error("Piano non trovato");
  }
  return plan;
}

export async function togglePlanChecklistItem(itemId: string, checked: boolean) {
  const userId = await requireUserWriteAccess();
  const plan = await loadOwnedPlan(userId);
  const nextState = {
    ...(plan.checklistState ?? {}),
    [itemId]: checked,
  };

  const db = getDb();
  await db
    .update(investmentPlans)
    .set({
      checklistState: nextState,
      updatedAt: new Date(),
    })
    .where(eq(investmentPlans.userId, userId));

  revalidatePath(PLAN_PATH);
}

export async function togglePlanPacTranche(
  trancheId: string,
  completed: boolean,
) {
  const userId = await requireUserWriteAccess();
  const plan = await loadOwnedPlan(userId);
  const nextState = {
    ...(plan.pacTranchesState ?? {}),
    [trancheId]: completed
      ? { completed: true, completedAt: getRomeDate() }
      : { completed: false },
  };

  const db = getDb();
  await db
    .update(investmentPlans)
    .set({
      pacTranchesState: nextState,
      updatedAt: new Date(),
    })
    .where(eq(investmentPlans.userId, userId));

  revalidatePath(PLAN_PATH);
}

export async function addPlanReviewEntry(
  type: PlanReviewEntryType,
  note: string,
) {
  const userId = await requireUserWriteAccess();
  const trimmed = note.trim();
  if (!trimmed) {
    throw new Error("Inserisci una nota per il controllo");
  }

  const plan = await loadOwnedPlan(userId);
  const entry: PlanReviewEntry = {
    id: uuidv4(),
    date: getRomeDate(),
    type,
    note: trimmed.slice(0, 500),
  };

  const nextLog = [entry, ...(plan.reviewLog ?? [])].slice(0, 50);

  const db = getDb();
  await db
    .update(investmentPlans)
    .set({
      reviewLog: nextLog,
      updatedAt: new Date(),
    })
    .where(eq(investmentPlans.userId, userId));

  revalidatePath(PLAN_PATH);
  return entry;
}

export async function deletePlanReviewEntry(entryId: string) {
  const userId = await requireUserWriteAccess();
  const plan = await loadOwnedPlan(userId);
  const nextLog = (plan.reviewLog ?? []).filter((entry) => entry.id !== entryId);

  const db = getDb();
  await db
    .update(investmentPlans)
    .set({
      reviewLog: nextLog,
      updatedAt: new Date(),
    })
    .where(eq(investmentPlans.userId, userId));

  revalidatePath(PLAN_PATH);
}
