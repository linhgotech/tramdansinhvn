export default function WardLoadingSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-8 w-48 rounded-xl bg-slate-200" />
        <div className="h-44 w-full rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-32 rounded-2xl bg-slate-200" />
          <div className="h-32 rounded-2xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
