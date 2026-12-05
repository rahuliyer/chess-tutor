import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isClerkConfigured, isTestAuthBypassEnabled } from "@/lib/auth-config";

const activeClerkMiddleware = clerkMiddleware();

export default function middleware(request: NextRequest, event: NextFetchEvent) {
  if (isTestAuthBypassEnabled() || !isClerkConfigured()) {
    return NextResponse.next();
  }
  return activeClerkMiddleware(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|wasm)).*)",
    "/(api|trpc)(.*)",
  ],
};
