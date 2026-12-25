import { PageLoading } from "@/components/page-loading";

export default function Loading() {
  return (
    <div className="gutter min-h-dvh bg-[linear-gradient(160deg,#ffd9d9,#ffe5d2)] py-12">
      <div className="mx-auto max-w-[760px]">
        <PageLoading />
      </div>
    </div>
  );
}
