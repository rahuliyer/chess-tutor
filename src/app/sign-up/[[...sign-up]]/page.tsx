import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { isClerkConfigured } from "@/lib/auth";

export default function SignUpPage() {
  if (!isClerkConfigured()) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold text-ink">
          Local Study Mode Active
        </h1>
        <p className="text-sm text-ink-3">
          Clerk keys are not configured in this environment. You can continue
          using Chess Tutor directly in local study mode.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 text-sm font-medium text-ink transition hover:bg-accent-strong"
        >
          Return to Roadmap
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-4 py-8">
      <SignUp />
    </div>
  );
}
