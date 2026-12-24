export default function HomePage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full max-w-md rounded-xl border border-border-subtle bg-surface p-8 shadow-xs">
        <div className="flex items-center gap-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="h-9 w-9 shrink-0"
            fill="none"
          >
            <rect width="32" height="32" rx="8" fill="#0B1F4D" />
            <path
              d="M14 8h4v6h6v4h-6v6h-4v-6H8v-4h6V8Z"
              fill="#60A5FA"
            />
          </svg>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Salud Interna
            </h1>
            <p className="text-sm text-ink-muted">
              Sistema de gestión clínica
            </p>
          </div>
        </div>
        <p className="mt-6 text-sm leading-6 text-ink-muted">
          Base del proyecto inicializada correctamente. Los módulos clínicos se
          habilitarán progresivamente en las siguientes fases.
        </p>
      </section>
    </main>
  );
}
