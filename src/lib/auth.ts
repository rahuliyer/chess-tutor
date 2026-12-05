import { eq } from "drizzle-orm";
import { ensureDbSchemaReady, getDb, type AppDatabase } from "@/db";
import { users, type UserRow } from "@/db/schema";
import { isClerkConfigured, isTestAuthBypassEnabled } from "./auth-config";

export { isClerkConfigured, isTestAuthBypassEnabled };

export const TEST_LEARNER_ID = "test-learner";
export const TEST_LEARNER_CLERK_ID = "clerk_test_learner";

export interface UpsertLearnerInput {
  clerkId: string;
  id?: string;
  name?: string | null;
  email?: string | null;
}

export async function upsertLearnerInDb(
  db: AppDatabase,
  input: UpsertLearnerInput
): Promise<UserRow> {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, input.clerkId))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const id = input.id ?? `usr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const name = input.name?.trim() || "Chess Learner";
  const email = input.email ?? null;

  await db
    .insert(users)
    .values({
      id,
      clerkId: input.clerkId,
      name,
      email,
      estimatedElo: 650,
      currentLevelId: 1,
      unlockAllLevels: false,
    })
    .onConflictDoNothing({ target: users.clerkId });

  const [created] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, input.clerkId))
    .limit(1);

  if (!created) {
    throw new Error("Failed to provision learner record in database");
  }

  return created;
}

export async function getCurrentUser(
  dbOverride?: AppDatabase
): Promise<UserRow | null> {
  const db = dbOverride ?? getDb();

  if (isTestAuthBypassEnabled()) {
    await ensureDbSchemaReady(db);
    return upsertLearnerInDb(db, {
      id: TEST_LEARNER_ID,
      clerkId: TEST_LEARNER_CLERK_ID,
      name: "Local Learner",
      email: "learner@local.test",
    });
  }

  if (!isClerkConfigured()) {
    return null;
  }

  const { auth, currentUser } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  if (!userId) {
    return null;
  }

  await ensureDbSchemaReady(db);

  const clerkProfile = await currentUser();
  const displayName =
    [clerkProfile?.firstName, clerkProfile?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    clerkProfile?.username ||
    "Chess Learner";
  const primaryEmail =
    clerkProfile?.emailAddresses?.[0]?.emailAddress ?? null;

  return upsertLearnerInDb(db, {
    clerkId: userId,
    name: displayName,
    email: primaryEmail,
  });
}
