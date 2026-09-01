export default function AdminProjectsLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Cargando proyectos">
      <div className="flex items-center justify-between">
        <div>
          <div className="h-7 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-2 h-4 w-96 max-w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        </div>
        <div className="h-9 w-32 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="h-48 animate-pulse rounded-lg border bg-white dark:bg-zinc-950 dark:border-zinc-800" />
    </div>
  );
}