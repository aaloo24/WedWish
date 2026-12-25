/** Allows only addresses inside this site, so a link cannot send people somewhere else after login. */
export function safePath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\\\u0000-\u001f]/.test(value)) return fallback;
  const url = new URL(value, "http://site.invalid");
  return url.host === "site.invalid" ? url.pathname + url.search : fallback;
}
