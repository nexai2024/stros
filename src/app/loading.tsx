import { PageLoading } from "@/components/page-loading";

export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <PageLoading label="Loading page…" />
    </div>
  );
}
