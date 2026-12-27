export default function PlannerLoading() {
  return (
    <div className="animate-pulse space-y-4 p-4 sm:p-6" aria-label="Loading">
      <div className="h-8 w-48 rounded-md bg-surface-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-surface-muted" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-surface-muted" />
    </div>
  );
}
