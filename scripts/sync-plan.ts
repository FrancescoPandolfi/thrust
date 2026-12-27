import { asc, eq } from "drizzle-orm";
import path from "node:path";
import { getDb } from "../lib/db";
import {
  DEFAULT_PLAN_DIR,
  parseLocalInvestmentPlan,
} from "../lib/investment-plan-parser";
import { investmentPlans, users } from "../lib/schema";

async function resolveTargetUser() {
  const db = getDb();
  const explicitEmail =
    process.env.PLAN_USER_EMAIL?.trim() ||
    process.env.SEED_USER_EMAIL?.trim() ||
    null;

  if (explicitEmail) {
    const [found] = await db
      .select({ id: users.id, email: users.email, role: users.role })
      .from(users)
      .where(eq(users.email, explicitEmail.toLowerCase()))
      .limit(1);
    if (found) return found;
  }

  const [admin] = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.role, "admin"))
    .orderBy(asc(users.createdAt))
    .limit(1);

  if (admin) return admin;

  const [first] = await db
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .orderBy(asc(users.createdAt))
    .limit(1);

  if (!first) {
    throw new Error("Nessun utente trovato nel database. Esegui prima npm run db:seed.");
  }

  return first;
}

async function main() {
  const customDir = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_PLAN_DIR;
  const { document, sourceHash } = parseLocalInvestmentPlan(customDir);
  const user = await resolveTargetUser();
  const db = getDb();
  const now = new Date();

  await db
    .insert(investmentPlans)
    .values({
      userId: user.id,
      title: document.parameters.title,
      horizon: document.parameters.horizon,
      sourceHash,
      planData: document,
      syncedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: investmentPlans.userId,
      set: {
        title: document.parameters.title,
        horizon: document.parameters.horizon,
        sourceHash,
        planData: document,
        syncedAt: now,
        updatedAt: now,
      },
    });

  const targetSum = document.targets.reduce((sum, item) => sum + item.targetPct, 0);
  console.log("Piano sincronizzato con successo su Thrust:");
  console.log(`- Cartella sorgente: ${customDir}`);
  console.log(`- Utente: ${user.email}`);
  console.log(`- Titolo: ${document.parameters.title} (${document.parameters.horizon})`);
  console.log(`- Strumenti target: ${document.targets.length} (somma ${targetSum.toFixed(1)}%)`);
  console.log(`- Voci PAC / cadenze: ${document.pacPlan.length}`);
  console.log(`- Regole: ${document.ruleSections.length} sezioni · Checklist: ${document.checklist.length} punti`);
  console.log(`- Hash: ${sourceHash.slice(0, 12)}`);
}

main().catch((error) => {
  console.error("Errore durante la sincronizzazione del piano:", error);
  process.exit(1);
});
