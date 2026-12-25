/** Soft shapes in place of the page while it loads. */
export function PageLoading() {
  return (
    <div role="status" className="grid gap-6">
      <span className="sr-only">Loading</span>
      <div className="h-11 w-3/5 max-w-[360px] animate-pulse rounded-2xl bg-[#f8ddd2]" />
      <div className="h-52 animate-pulse rounded-3xl bg-[#fbe5da]" />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="h-40 animate-pulse rounded-3xl bg-[#fbe5da]" />
        <div className="h-40 animate-pulse rounded-3xl bg-[#fbe5da]" />
      </div>
    </div>
  );
}
