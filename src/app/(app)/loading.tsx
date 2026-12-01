export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy aria-label="Cargando">
      <div className="h-8 w-48 rounded-xl bg-surface-2" />
      <div className="h-44 rounded-card bg-surface-2" />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="h-64 rounded-card bg-surface-2 lg:col-span-2" />
        <div className="h-64 rounded-card bg-surface-2" />
      </div>
    </div>
  );
}
