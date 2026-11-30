import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { isClerkConfigured } from "@/lib/auth";

export default function SignInPage() {
  if (!isClerkConfigured()) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold text-slate-100">
          Local Study Mode Active
        </h1>
        <p className="text-sm text-slate-400">
          Clerk keys are not configured in this environment. Set{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 text-emerald-300">
            NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
          </code>{" "}
          and{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 text-emerald-300">
            CLERK_SECRET_KEY
          </code>{" "}
          to enable live sign-in.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-600 px-5 text-sm font-medium text-white transition hover:bg-emerald-500"
        >
          Return to Roadmap
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70dvh] items-center justify-center px-4 py-8">
      <SignIn />
    </div>
  );
}
