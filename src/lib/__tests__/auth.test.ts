import { afterEach, describe, expect, it } from "vitest";
import { ensureSchema } from "@/db/ensure-schema";
import { createDbConnection } from "@/db";
import {
  getCurrentUser,
  isClerkConfigured,
  isTestAuthBypassEnabled,
  TEST_LEARNER_ID,
  upsertLearnerInDb,
} from "../auth";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("Auth boundary & Turso user sync", () => {
  it("disables test auth bypass whenever real Clerk keys are present", () => {
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_123";
    process.env.CLERK_SECRET_KEY = "sk_test_123";
    process.env.ALLOW_TEST_AUTH_BYPASS = "true";

    expect(isClerkConfigured()).toBe(true);
    expect(isTestAuthBypassEnabled()).toBe(false);
  });

  it("enables test auth bypass only when explicitly requested and Clerk is absent", () => {
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    process.env.ALLOW_TEST_AUTH_BYPASS = "true";

    expect(isClerkConfigured()).toBe(false);
    expect(isTestAuthBypassEnabled()).toBe(true);
  });

  it("provisions deterministic test learner idempotently in libSQL", async () => {
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    process.env.ALLOW_TEST_AUTH_BYPASS = "true";

    const { client, db } = createDbConnection("file::memory:");
    await ensureSchema(client);

    const first = await getCurrentUser(db);
    const second = await getCurrentUser(db);

    expect(first?.id).toBe(TEST_LEARNER_ID);
    expect(second?.id).toBe(TEST_LEARNER_ID);
    expect(first?.estimatedElo).toBe(650);

    const custom = await upsertLearnerInDb(db, {
      clerkId: "user_abc",
      name: "Alice",
      email: "alice@example.com",
    });
    const customAgain = await upsertLearnerInDb(db, {
      clerkId: "user_abc",
      name: "Alice",
    });
    expect(custom.id).toBe(customAgain.id);
    expect(custom.name).toBe("Alice");

    client.close();
  });
});
