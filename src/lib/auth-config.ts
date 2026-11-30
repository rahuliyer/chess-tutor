export function isClerkConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.CLERK_SECRET_KEY
  );
}

/**
 * Hermetic test/dev bypass is strictly disabled whenever real Clerk keys are
 * configured so production deployments with Clerk can never accidentally bypass auth.
 */
export function isTestAuthBypassEnabled(): boolean {
  if (isClerkConfigured()) return false;
  return process.env.ALLOW_TEST_AUTH_BYPASS === "true";
}
