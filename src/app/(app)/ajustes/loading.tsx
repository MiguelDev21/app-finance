/** Mientras carga cualquier pantalla de Ajustes: esqueleto con la forma de la lista. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse space-y-5" aria-busy>
      <div className="h-4 w-20 rounded-lg bg-surface-2" />
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-xl bg-surface-2" />
        <div className="h-4 w-72 max-w-full rounded-lg bg-surface-2" />
      </div>
      <div className="h-28 rounded-card bg-surface-2" />
      <div className="space-y-2 rounded-card border border-border p-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3">
            <div className="size-11 shrink-0 rounded-2xl bg-surface-2" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded-lg bg-surface-2" />
              <div className="h-3 w-3/4 rounded-lg bg-surface-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
