import type { Instrumentation } from "next";

/** Emails us when a page crashes, at most five times a day. It never includes private links or people's details. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { reportCrash } = await import("@/lib/email/report-crash");
  const digest = typeof error === "object" && error && "digest" in error ? String(error.digest) : "none";
  await reportCrash(`${request.method} ${context.routePath}`, digest);
};
