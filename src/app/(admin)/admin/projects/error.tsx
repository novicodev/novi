"use client";

export default function AdminProjectsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
      <h2 className="text-sm font-semibold text-red-800 dark:text-red-200">
        No se pudo cargar el workspace del proyecto
      </h2>
      <p className="mt-1 text-sm text-red-700 dark:text-red-300">
        {error.message || "Ocurrió un error inesperado."}
      </p>
      <button
        onClick={reset}
        className="mt-4 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
      >
        Reintentar
      </button>
    </div>
  );
}